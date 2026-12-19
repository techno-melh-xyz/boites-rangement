# Boîtes de rangement · Fablab des Loges

[Accueil](https://techno-melh-xyz.github.io/boites-rangement/) · [Boîte à charnière](https://techno-melh-xyz.github.io/boites-rangement/boite-charniere/) · [Édition du menu dans Moodle](https://enseignement.techno-melh.xyz/local/appaccess/boites_manage.php)

Site statique pour GitHub Pages, branche `main`, dossier `/ (root)`. Chaque générateur possède son propre dossier avec un `index.html`. Le catalogue et le bandeau commun utilisent la même liste de modèles. Le lien Accueil et l’accès à l’administration restent fixes.

## Modifier le menu

1. Installer la mise à jour Moodle **local_appaccess 0.6.0-alpha** par-dessus la version existante. Aucune création de client OAuth n’est nécessaire pour le menu.
2. Cliquer sur **Administration Moodle** dans le bandeau, puis se connecter comme administrateur du site. L’éditeur est aussi accessible via le Gestionnaire des applications externes.
3. Modifier les intitulés, ajouter un dossier, déplacer ou retirer des entrées. Enregistrer et revenir à l’onglet du Fablab. La liste est relue lorsque la fenêtre revient au premier plan ou au rechargement. Retirer un lien ne supprime pas le dossier et ne rend pas ses fichiers privés.

La liste publique provient de `local/appaccess/boites_menu.php`. Si Moodle ne répond pas, le navigateur reprend la dernière liste valide pendant sept jours ou utilise le modèle initial. Les visiteurs peuvent ouvrir les applications sans compte. L’édition et les contrôles d’accès sont uniquement dans Moodle.

## Ajouter une application

Créer un dossier à la racine, par exemple `boite-coulissante/`. Déposer les fichiers du générateur, dont `index.html`. Dans le head, ajouter la feuille de style, puis placer le conteneur et le script au début du body.

```html
<link rel="stylesheet" href="../commun/menu.css">
```

```html
<div id="menu-boites" data-dossier="boite-coulissante"></div>
<script src="../commun/menu.js"></script>
```

Vérifier le lien une fois le dossier publié. Saisir dans Moodle le nom du dossier seul, sans barre oblique ni URL. Seuls les noms en minuscules commençant par une lettre et contenant des lettres ASCII, des chiffres, des tirets ou des tirets bas sont admis. Le dossier `commun` est réservé. Le menu peut comporter jusqu’à 30 modèles. La publication d’une entrée n’ajoute pas automatiquement le code du générateur.

## Boîte à charnière

L’application conserve les profils locaux Isorel, PMMA et contreplaqué. Le guide de montage contient un exemple en 4 mm. Les SVG correspondants sont dans `boite-charniere/exemples/`. Tester le jeu avec une éprouvette avant fabrication. La compensation du trait est déjà appliquée dans les SVG. Les repères ne sont pas gravés.

Lancer `node verify.cjs` pour les contrôles géométriques. La triangulation utilise Mapbox Earcut 2.2.4, licence ISC incluse. Conception originale inspirée du [coffret articulé FlexCut3D](https://www.flexcut3d.com/store/box-hinge-6a5175f7) et des profils de [Photophore](https://github.com/techno-melh-xyz/photophore).
