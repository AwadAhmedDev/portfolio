# Sources des CV

Sources modifiables des deux CV publiés dans `public/cv/` :

- `cv-fr.html` : CV en français → `public/cv/awad-cv-fr.pdf`
- `cv-en.html` : CV en anglais → `public/cv/awad-cv-en.pdf`
- `cv.css` : mise en page commune (A4, une page, couleur d'accent du portfolio)

Ce dossier est **public**, comme tout le dépôt. Il ne contient que ce que les PDF publient déjà : ni e-mail, ni téléphone, ni adresse postale (EF-7).

## Générer les PDF

Avec Microsoft Edge, sans rien installer (PowerShell, depuis la racine du dépôt) :

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
foreach ($l in 'fr','en') {
  $in = 'file:///' + ((Resolve-Path "cv\cv-$l.html").Path -replace '\\','/')
  Start-Process $edge -Wait -ArgumentList '--headless=new','--disable-gpu','--no-pdf-header-footer',"--user-data-dir=$env:TEMP\edge-cv","--print-to-pdf=$PWD\public\cv\awad-cv-$l.pdf",$in
}
```

Après chaque génération :

1. Chaque PDF doit faire **une seule page**.
2. Les liens doivent rester cliquables.
3. Mettre à jour la taille affichée dans `content/site.ts` et dans `docs/contenus.md` (§4.5).
4. Quand le nom de domaine du portfolio sera acheté, remplacer l'adresse provisoire du lien « Portfolio » dans les deux fichiers HTML.
