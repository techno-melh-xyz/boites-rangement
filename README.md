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

### Dépassement des tenons pour le ponçage

Dans **Réglages avancés**, le curseur **Dépassement des tenons** ajoute de 0 à 2 mm par extrémité, par pas de 0,01 mm. La valeur par défaut de 0 mm conserve les plans précédents. Avec une plaque de 3 mm et un dépassement de 0,25 mm, un doigt traversant de 3 mm mesure 3,25 mm avant ponçage. Une pièce avec des tenons sur deux bords opposés gagne 0,50 mm au total.

La surépaisseur s’applique aux doigts complémentaires du fond, des parois et du couvercle, aux pivots latéraux et aux deux tenons de chaque lamelle intérieure. Les épaulements, mortaises, perçages, axes, bagues et jeux conservent leurs cotes. La compensation du trait intervient ensuite, indépendamment du dépassement.

Les trois plans SVG et l’éprouvette incluent la surépaisseur. Le bouton **Voir avant ponçage** ferme le couvercle à 0° pour afficher les tenons bruts. L’ouverture et les dimensions de la boîte correspondent au montage après ponçage. Tester sur une chute, emboîter les pièces à sec et poncer à fleur avant la rotation. Pour les charnières intérieures, araser les tenons avant de poser les vis. Pour les pivots à bague, aligner la bague sur le flanc et poncer uniquement le bout du tenon.

## Charnière et navigation

En haut à gauche, le logo et « Retour aux applications » ouvrent le [portail MELH](https://applications.techno-melh.xyz/). « Toutes les boîtes » revient au catalogue. Ces deux liens restent accessibles indépendamment du menu géré dans Moodle.

Le modèle initial reste le couvercle à bords sur pivots latéraux avec bagues.

| Couvercle | Charnières | Pièces à découper, hors test |
| --- | --- | --- |
| [Plat](https://techno-melh-xyz.github.io/boites-rangement/boite-charniere/?couvercle=plat&pivot=simple) | Latérales, tenons intégrés | 6 sans bagues, 8 avec bagues |
| À bords | Latérales | 10 sans bagues, 12 avec bagues |
| [À bords](https://techno-melh-xyz.github.io/boites-rangement/boite-charniere/?charnieres=interieures) | Intérieures, deux groupes de cinq lames | 20, plus deux axes et dix vis à fournir séparément |

En mode **Plat**, la pièce 6 remplace les cinq pièces du couvercle. Sa hauteur est celle de la plaque. La hauteur du socle est mesurée sous le plateau. L’encombrement fermé comprend les oreilles qui dépassent du plateau.

### Charnières intérieures à double tenon

[Voir les fixations de dos](https://techno-melh-xyz.github.io/boites-rangement/boite-charniere/?charnieres=interieures&vue=dos)

Les flancs restent sans perçage. Chaque lame comporte deux tenons qui traversent la paroi arrière et une vis la fixe depuis l’extérieur, à mi-distance des deux tenons. Le dos du socle (pièce 3) reçoit douze mortaises et six vis. Celui du couvercle (pièce 8) reçoit huit mortaises et quatre vis. Les deux arrondis dépassent à l’arrière et sont compris dans la profondeur indiquée.

Le champ **Ø de passage des vis** règle le diamètre final des trous dans les deux parois, compensation laser comprise. Il vaut 2,2 mm par défaut en épaisseur 3 mm. La plage du réglage dépend de l’épaisseur. Les hauteurs minimales des dos tiennent compte de la place nécessaire aux deux tenons et au passage de vis.

1. Découper le **Plan de test seul**. Insérer les deux tenons dans les mortaises de l’éprouvette. Le trou central de la plaque sert à repérer l’avant-trou dans le chant de la lame. Réaliser cet avant-trou séparément et choisir un diamètre adapté à la vis et à la matière. La profondeur totale disponible, dos compris, vaut trois fois l’épaisseur de plaque. Utiliser une vis plus courte. Vérifier la tenue sans fendre la lame, particulièrement dans les plaques fines.
2. Préparer les groupes 11 à 15 et 16 à 20. Chaque axe mesure cinq épaisseurs de plaque plus quatre intervalles de 0,3 mm. Pour une plaque de 3 mm, prévoir deux axes de 16,2 mm, de diamètre 3 mm par défaut (réglable de 2 à 4 mm).
3. Avant de monter les flancs, emboîter les tenons depuis l’intérieur, puis prépercer les chants et visser depuis l’extérieur. Tester le débattement et l’espace disponible pour les têtes de vis avant le serrage final. Les vis et les axes sont à fournir séparément. La vue de dos montre les passages de vis libres.

### Pivots latéraux

Sur le modèle à bords, le réglage par défaut **Avec bagues** ajoute deux bagues aux dix pièces du coffret. Leur carré intérieur s’emboîte sur chaque tenon de la traverse 8 et leur diamètre extérieur tourne dans les flancs du socle. En **Pivot simple**, les tenons tournent directement dans les perçages. Le changement de mode recalcule les flancs et le couvercle.

| Épaisseur | Ø bague | Ø logement | Ø oreille | Carré nominal |
| --- | --- | --- | --- | --- |
| 3 mm | 8 mm | 8,30 mm | 14 mm | 3 mm |
| 4 mm | 10 mm | 10,30 mm | 18 mm | 4 mm |

Les valeurs du tableau sont les dimensions physiques visées avant ajout de la compensation aux tracés. Le jeu radial par défaut vaut 0,15 mm avec bague et 0,20 mm en pivot simple. Le jeu du carré s’ajoute à chaque face. Les diamètres sont recalculés lors d’un changement d’épaisseur. Le générateur adapte les valeurs minimales à la place nécessaire pour le pivot et la liaison du couvercle.

Le menu **Plan de découpe** affiche la boîte seule (par défaut), la boîte et le test sur une même plaque, ou le test seul. **Exporter le SVG** reprend le plan sélectionné, même après un retour à la vue 3D. Le plan combiné conserve les numéros de la boîte et attribue les derniers numéros aux pièces du test. Le guide de montage montre toujours la boîte seule.

Les réglages avancés proposent un export séparé des bagues et des six ou dix autres pièces. Pour une découpe séparée, utiliser la même épaisseur, vérifier la compensation de chaque plaque et conserver le mode avec bagues pour les deux exports. Commencer par l’éprouvette. La bague doit être solidaire de son tenon, sans adhérer au flanc. Une validation physique est nécessaire selon les tolérances de découpe.
