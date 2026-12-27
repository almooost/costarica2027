# Geschützte Website

Die Website entschlüsselt ihren Inhalt nach Eingabe des PINs im Browser. Der PIN wird nicht gespeichert oder an einen Server gesendet; nach dem Neuladen ist er erneut erforderlich.

Die Seite war zuvor öffentlich. Frühere Versionen im Git-Verlauf und bereits gespeicherte Kopien bleiben öffentlich zugänglich. Ein sechsstelliger PIN bietet nur begrenzten Schutz.

## Inhalt bearbeiten

Mit Node.js den Inhalt ausserhalb des Repositorys entschlüsseln, bearbeiten und wieder verschlüsseln:

```sh
umask 077
workdir="$(mktemp -d)"
node tools/site-lock.mjs decrypt site.enc.json "$workdir/site.html"
# "$workdir/site.html" bearbeiten
node tools/site-lock.mjs encrypt "$workdir/site.html" site.enc.json
rm "$workdir/site.html"
rmdir "$workdir"
```

Das Werkzeug fragt nach dem PIN, ohne ihn auf einem Terminal anzuzeigen. Niemals den PIN oder die entschlüsselte Datei ins Repository einchecken. Das Löschen der temporären Datei garantiert keine sichere Löschung auf dem Datenträger. Die Seite benötigt HTTPS oder localhost für die Browser-Entschlüsselung.
