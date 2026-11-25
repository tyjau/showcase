#!/usr/bin/env bash
# chemin-ftps.sh — le chemin du repli FTPS, DÉRIVÉ du chemin SSH unique de la cible (K-1468, décision du PO du 25/11 :
# un seul chemin distant par cible ; BACK_REMOTE_DIR / FRONT_REMOTE_DIR disparaissent).
#
# Le compte FTP cPanel est ENFERMÉ dans un dossier de son choix (sa « racine », mesurée le 25/11 : deux segments
# sous le HOME, et différente d'un compte à l'autre). Ce n'est pas un second chemin de la cible : c'est un attribut du
# COMPTE FTP, posé avec ses identifiants (BACK_FTP_RACINE, FRONT_FTP_RACINE). Le chemin FTP est le chemin SSH relu
# depuis cette racine :
#   SSH « public_html/a/guardian » + racine « public_html/a » → FTP « guardian/ »
# (terminé par « / » : les appelants écrivent ${REMOTE_DIR}vendor).
#
#   bash deploy/chemin-ftps.sh <chemin SSH de la cible> <racine du compte FTP>
#     → imprime le chemin FTP ; RC 1 = refus nommé, rien imprimé.
#
# Les deux chemins s'écrivent relatifs au HOME du compte (« ~/… » et « /home/<compte>/… » sont acceptés et ramenés).
# Refus : l'un des deux vide ; « .. » ; un absolu hors de /home/<compte>/ ; un caractère hors de [A-Za-z0-9._/-] (le
# chemin entre dans un script lftp) ; un chemin SSH qui n'est PAS sous la racine FTP (le compte n'y a pas accès, et
# aucune devinette n'est faite avant un miroir --delete) ; un chemin SSH ÉGAL à la racine (le miroir effacerait tout ce
# que le compte voit).
set -uo pipefail
SSH_ENTREE="${1:-}"
RACINE_ENTREE="${2:-}"
refuse() { echo "❌ chemin FTPS : $*" >&2; exit 1; }

# Ramène un chemin au HOME du compte, sans « ./ » ni « / » final ; refuse ce qui ne s'y ramène pas.
normaliser() {
  local nom="$1" entree="$2" d="$2"
  [ -n "$d" ] || refuse "$nom vide"
  case "$d" in
    '~')    d='' ;;
    '~/'*)  d="${d#\~/}" ;;
  esac
  case "$d" in
    /home/*/*) d="${d#/home/}"; d="${d#*/}" ;;
    /home/*)   d='' ;;
    /*)        refuse "$nom « $entree » est absolu hors de /home/<compte>/" ;;
  esac
  while [ "${d#./}" != "$d" ]; do d="${d#./}"; done
  case "/$d/" in */../*) refuse "$nom « $entree » contient « .. »" ;; esac
  while [ "${d%/}" != "$d" ]; do d="${d%/}"; done
  [ -n "$d" ] && [ "$d" != "." ] || refuse "$nom « $entree » désigne le HOME du compte lui-même"
  [[ "$d" =~ ^[A-Za-z0-9._/-]+$ ]] || refuse "$nom « $entree » porte autre chose que [A-Za-z0-9._/-]"
  printf '%s' "$d"
}

SSH=$(normaliser "chemin SSH (BACK_SSH_REMOTE_DIR / FRONT_SSH_REMOTE_DIR)" "$SSH_ENTREE") || exit 1
[ -n "$RACINE_ENTREE" ] || refuse "racine du compte FTP (BACK_FTP_RACINE / FRONT_FTP_RACINE) vide"
# Un compte FTP PRINCIPAL a pour racine le HOME lui-même : « ~ » le dit explicitement (jamais par défaut, jamais vide).
case "$RACINE_ENTREE" in
  '~'|'~/') printf '%s/\n' "$SSH"; exit 0 ;;
esac
RACINE=$(normaliser "racine du compte FTP (BACK_FTP_RACINE / FRONT_FTP_RACINE)" "$RACINE_ENTREE") || exit 1
[ "$SSH" != "$RACINE" ] || refuse "le chemin SSH EST la racine du compte FTP : un miroir --delete effacerait tout ce que le compte voit"
case "$SSH/" in
  "$RACINE"/*) ;;
  *) refuse "le chemin SSH n'est pas sous la racine du compte FTP : ce compte n'y a pas accès (aucune devinette avant un --delete)" ;;
esac
printf '%s/\n' "${SSH#"$RACINE"/}"
