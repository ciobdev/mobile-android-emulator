# Equipe și acces la mașini

| Rol | Echipă | Mașini | Versiuni |
| --- | --- | --- | --- |
| Admin (creator) | Creează echipa, gestionează Manager/Developer și revocă accesul. | Vede inventarul. | Inspecție administrativă pe mașină permisă de reguli. |
| Manager | Vede membrii și poate schimba mașina unui Developer existent. Nu acordă și nu schimbă rolurile. | Vede inventarul. | Inspecție pe mașină permisă de reguli. |
| Developer | Își vede rolul, nu poate edita echipa sau invita membri. | Primește acces la o singură mașină. Fără setări, variabile de mediu, Docker sau acces shell. | Poate trimite o cerere cu link GitHub Release APK, versiune și SHA-256 doar la mașina sa. |

Datele sunt separate pe echipă în Firestore. Schimbarea sau revocarea grantului este verificată pe server la fiecare cerere. Indexul de tip collection group pe uid este necesar ca fiecare utilizator să își descopere echipele.

## Limită explicită: coadă, nu instalare

Clientul web nu înscrie mașini sau runneri și nu scrie setări. Cererile de release stau în starea awaiting_runner; niciun client web nu o poate schimba. Nici fișierele APK, nici secretele nu sunt stocate în Firestore. Nu folosi un APK ca și cum ar fi instalat până când un agent autentificat nu confirmă rezultatul.

Etapa următoare: asociere cu un cod de unică folosință, identitate per runner, conexiune outbound, preluare autorizată doar din coada mașinii respective, verificare digest și semnătură, instalare izolată și confirmare din agent. Un import direct de fișier necesită stocare privată cu dimensiune limitată și download temporar sau un canal autentificat către runner, nu o cale către un socket Docker sau ADB public. Setările administrative și valorile secrete rămân exclusiv în backendul de control, niciodată în documentele mașinii vizibile developerului.

Pentru lansare: aplică și verifică regulile și indexul exact pe proiectul Matrix Runner (niciodată ThriveSolution), apoi publică frontendul. Verifică două conturi reale, două echipe, revocarea accesului și eșecul oricărei scrieri la setări înainte de a conecta un runner.
