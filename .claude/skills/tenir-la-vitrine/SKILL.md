---
name: tenir-la-vitrine
description: Préparer le lot hebdomadaire du site vitrine, ou y corriger une carte. À utiliser avant tout travail dans ce dépôt.
---

# Tenir la vitrine

La procédure complète vit dans `skyrh-docs/runbooks/tenir-la-vitrine.md`. Ce qui ne s'oublie pas :

- Une carte se vérifie sur `origin/main` **et** contre les décisions plus récentes avant d'être codée.
- Regarde `git branch --no-merged origin/main` : du travail fini peut dormir sur une branche locale.
- **Rien d'inventé sur le site public** : ni chiffre, ni client, ni témoignage, ni état de service sans mesure réelle.
- La relecture des référentiels pays est interne : le site ne la montre pas.
- Les textes sont en `dictionaries/fr.json` et `en.json` : insère le texte, ne réécris pas le fichier.
- Avant de livrer : `npm run lint`, `npx tsc --noEmit`, `npm test`, `node scripts/gen-config-keys.mjs --check`.
