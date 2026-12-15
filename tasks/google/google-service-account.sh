#!/usr/bin/env bash
# Manage per-project Google service accounts for `npm run gdoc`
# (fetch-google-json.js).
# Run by a Pudding editor with gcloud access, not by contributors.
#
#   npm run gdoc:setup -- init                  one time: enable the Docs and Sheets APIs
#   npm run gdoc:setup -- create <project>      new service account + key
#   npm run gdoc:setup -- rotate <project>      new key, then delete the old ones
#   npm run gdoc:setup -- delete <project>      remove the service account (revokes all keys)
#   npm run gdoc:setup -- list                  list service accounts
#
# Service accounts live in the pudding-gdocs Google Cloud project. To use a
# different one, set PUDDING_GCP_PROJECT or pass --gcp-project <id>. Keys are
# written to ~/.config/pudding-google/ unless you pass --out <dir>.
set -Eeuo pipefail

GCP_PROJECT="${PUDDING_GCP_PROJECT:-pudding-gdocs}"
OUT_DIR="${HOME}/.config/pudding-google"

main() {
	local cmd="${1:-help}"
	shift || true

	local args=()
	while [[ $# -gt 0 ]]; do
		case "$1" in
		--gcp-project) GCP_PROJECT="$2"; shift 2 ;;
		--out) OUT_DIR="$2"; shift 2 ;;
		*) args+=("$1"); shift ;;
		esac
	done

	case "$cmd" in
	init | create | rotate | delete | list) ;;
	*) usage; exit 0 ;;
	esac

	preflight

	case "$cmd" in
	init) cmd_init ;;
	create) cmd_create "${args[0]:-}" ;;
	rotate) cmd_rotate "${args[0]:-}" ;;
	delete) cmd_delete "${args[0]:-}" ;;
	list) cmd_list ;;
	esac
}

usage() {
	# Print the comment block at the top of this file
	awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
}

info() { echo -e "\033[0;34m$*\033[0m"; }
warn() { echo -e "\033[0;33m$*\033[0m" >&2; }
fail() { echo -e "\033[0;31m$*\033[0m" >&2; exit 1; }

preflight() {
	command -v gcloud >/dev/null ||
		fail "gcloud is not installed. See https://cloud.google.com/sdk/docs/install"
	[[ -n "$GCP_PROJECT" ]] ||
		fail "No Google Cloud project given. Pass --gcp-project <id> or set PUDDING_GCP_PROJECT."
	[[ -n "$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null)" ]] ||
		fail "gcloud is not logged in. Run: gcloud auth login"
}

# Service account IDs: 6-30 chars, lowercase letters, digits and hyphens,
# starting with a letter.
account_id() {
	local name="$1"
	[[ -n "$name" ]] || fail "Missing project name."
	local id
	id="$(echo "$name" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9-]+/-/g; s/^-+//; s/-+$//')"
	[[ "$id" =~ ^[a-z] ]] || id="p-${id}"
	[[ ${#id} -ge 6 ]] || id="${id}-gdocs"
	if [[ ${#id} -gt 30 ]]; then
		id="$(echo "${id:0:30}" | sed -E 's/-+$//')"
		warn "Shortened service account ID to ${id} (30 character limit)."
	fi
	echo "$id"
}

email_for() { echo "$1@${GCP_PROJECT}.iam.gserviceaccount.com"; }

create_key() {
	local email="$1" id="$2"
	mkdir -p "$OUT_DIR"
	chmod 700 "$OUT_DIR"
	local key_file="${OUT_DIR}/${id}-sa-key.json"
	[[ ! -e "$key_file" ]] || mv "$key_file" "${key_file}.old"

	if ! gcloud iam service-accounts keys create "$key_file" \
		--iam-account="$email" --project="$GCP_PROJECT" --quiet; then
		warn "Key creation failed. If the error mentions iam.disableServiceAccountKeyCreation,"
		warn "an org admin needs to allow key creation on project ${GCP_PROJECT}."
		exit 1
	fi
	chmod 600 "$key_file"
	rm -f "${key_file}.old"
	echo "$key_file"
}

print_handoff() {
	local email="$1" key_file="$2"
	echo
	info "Done."
	echo "Key file:  ${key_file}"
	echo "Share docs with:  ${email}  (Viewer)"
	echo
	echo "Next:"
	echo "  1. Store the key file in the password manager for this project and share it with contributors."
	echo "  2. Each contributor saves it OUTSIDE the repo and adds to .env:"
	echo "       GOOGLE_APPLICATION_CREDENTIALS=~/.config/pudding-google/$(basename "$key_file")"
	echo "  3. Share each private Doc/Sheet with ${email} as Viewer."
}

cmd_init() {
	info "Enabling the Docs and Sheets APIs on ${GCP_PROJECT}"
	gcloud services enable docs.googleapis.com sheets.googleapis.com --project="$GCP_PROJECT"
	info "Done. Service accounts get no IAM roles; they can only read files shared with them."
}

cmd_create() {
	local id email key_file
	id="$(account_id "$1")"
	email="$(email_for "$id")"

	if gcloud iam service-accounts describe "$email" --project="$GCP_PROJECT" >/dev/null 2>&1; then
		fail "${email} already exists. Use 'rotate $1' for a new key."
	fi

	info "Creating service account ${email}"
	gcloud iam service-accounts create "$id" \
		--project="$GCP_PROJECT" \
		--display-name="$1 (gdocs)" \
		--description="Reads Google Docs/Sheets for the $1 project via npm run gdoc"

	info "Creating key"
	key_file="$(create_key "$email" "$id")"
	print_handoff "$email" "$key_file"
}

cmd_rotate() {
	local id email key_file new_key_id old_keys
	id="$(account_id "$1")"
	email="$(email_for "$id")"

	gcloud iam service-accounts describe "$email" --project="$GCP_PROJECT" >/dev/null 2>&1 ||
		fail "${email} does not exist. Use 'create $1' first."

	old_keys="$(gcloud iam service-accounts keys list --iam-account="$email" \
		--project="$GCP_PROJECT" --managed-by=user --format='value(name.basename())')"

	info "Creating new key"
	key_file="$(create_key "$email" "$id")"
	new_key_id="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).private_key_id)' "$key_file")"

	for key_id in $old_keys; do
		[[ "$key_id" == "$new_key_id" ]] && continue
		info "Deleting old key ${key_id}"
		gcloud iam service-accounts keys delete "$key_id" \
			--iam-account="$email" --project="$GCP_PROJECT" --quiet
	done

	print_handoff "$email" "$key_file"
	warn "Old keys no longer work. Replace the key in the password manager."
}

cmd_delete() {
	local id email
	id="$(account_id "$1")"
	email="$(email_for "$id")"

	read -r -p "Delete ${email}? Every key for it stops working. [y/N] " answer
	[[ "$answer" =~ ^[Yy]$ ]] || { echo "Cancelled."; exit 0; }

	gcloud iam service-accounts delete "$email" --project="$GCP_PROJECT" --quiet
	info "Deleted ${email}"
}

cmd_list() {
	gcloud iam service-accounts list --project="$GCP_PROJECT" \
		--filter='displayName:"(gdocs)"' \
		--format='table(email, displayName, disabled)'
}

main "$@"
