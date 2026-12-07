# Matrix Runner: 100 funcții noi + 50 de îmbunătățiri UI

Acest document extinde [primul roadmap](product-roadmap-50.md). Nu renumără loginul, importul automat și filtrele de repo din PR #7, sau rolurile de bază și coada inertă din PR #8. Toate intrările de mai jos sunt propuneri, nu funcții lansate. Fiecare are un criteriu observabil de acceptare.

**Ordinea de implementare:** (1) un pilot de upload APK și confirmare de la un runner real, (2) acces de echipă verificat cu două conturi, (3) automatizare CI, (4) raportare, integrări și scalare. P0 = pilot sau protecție necesară pentru lansare; P1 = următorul flux operațional; P2 = extindere după stabilizare. UI-01–UI-50 sunt îmbunătățiri distincte, nu implementări numărate din nou ca funcții.

### Primul release util

- **Verticala pilot:** F-001–F-010, F-011–F-012, F-016, F-020 și UI-21–UI-28. Folosește o singură mașină de test, APK aprobat, stocare privată temporară și fără porturi Docker/ADB publice.
- **Criterii obligatorii de livrare:** developerul trimite APK-ul către mașina lui; un alt cont nu vede fișierul sau jobul; întreruperea transferului nu dublează jobul; un digest greșit blochează instalarea; UI-ul spune „instalat” doar după confirmarea agentului.
- **Măsurăm:** timp până la primul APK instalat, procentul cererilor încheiate fără intervenția unui admin, rata eșecurilor pe etapă și costul per rulare. Începem cu o mașină; orice stocare sau serviciu plătit necesită o decizie separată. Nu începem cu SSO, containere arbitrare sau integrări multiple.


## Pilot: transport și instalare

- **F-001 · Protocol de capabilități versionat** [P0]: Un agent cu protocol incompatibil nu primește joburi și primește versiunea minimă necesară.
- **F-002 · Cheie de identitate generată pe mașină** [P0]: Copierea configurației fără cheia locală nu permite revendicarea altei mașini.
- **F-003 · Rotație de identitate fără reinstalare** [P0]: După confirmarea cheii noi, cererile semnate cu cea veche sunt respinse.
- **F-004 · Sesiune criptată outbound cu reconectare** [P0]: Agentul recuperează canalul după întreruperea rețelei fără porturi de intrare și fără joburi duplicate.
- **F-005 · Lease de execuție cu fencing** [P0]: După expirarea lease-ului, agentul vechi nu mai poate confirma sau modifica jobul.
- **F-006 · Transfer APK direct din browser** [P0]: Un fișier autorizat ajunge în stocare privată temporară; un alt cont nu poate descărca.
- **F-007 · Reluarea uploadului pe bucăți** [P0]: O întrerupere la 60% reia doar părțile lipsă și finalizează un singur obiect.
- **F-008 · Finalizare upload cu verificare de mărime** [P0]: Un obiect incomplet, prea mare sau diferit de manifest nu este pus în coadă.
- **F-009 · Recuperare a rezultatelor după căderea agentului** [P0]: Rezultatul local este retrimis controlat după repornire, fără reinstalare.
- **F-010 · Kill switch per echipă** [P0]: Admin poate bloca dispatch-ul nou imediat fără a pierde istoricul și poate reactiva explicit.

## APK-uri, semnare și proveniență

- **F-011 · Pin certificat semnatar per aplicație** [P0]: Un APK cu alt certificat decât cel aprobat nu se instalează, chiar dacă hashul fișierului e valid.
- **F-012 · Validare applicationId și versionCode** [P0]: Un build pentru altă aplicație sau cu versiune nepermisă e respins înainte de execuție.
- **F-013 · APK split instalat ca set atomic** [P1]: Setul cu base APK și splituri compatibile se validează complet înainte de instalare.
- **F-014 · Bundle Android intern fără resemnare implicită** [P2]: Un AAB configurat cu cheie de test distinctă produce splituri; lipsa cheii nu declanșează semnare automată.
- **F-015 · Validare attestation GitHub** [P1]: Un artifact cu atestare verificabilă indică repo-ul și workflow-ul; falsul e respins.
- **F-016 · Politică de ramuri pentru builduri eligibile** [P1]: O echipă poate accepta numai builduri produse de branchurile protejate desemnate.
- **F-017 · Verificare fișier la intrare** [P0]: Extensia .apk singură nu e suficientă; tipul invalid, fișierele goale sau arhivele excesive sunt refuzate.
- **F-018 · Carantină pentru builduri suspecte** [P1]: Un verdict de risc blochează dispatch-ul; resursa rămâne inaccesibilă developerului.
- **F-019 · Import cu termen scurt prin link semnat** [P1]: Linkul permite o singură preluare autorizată și expiră fără să expună obiectul public.
- **F-020 · Ștergerea uploadurilor abandonate** [P0]: Părțile transferurilor nefinalizate dispar automat fără să afecteze joburile active.

## GitHub și CI

- **F-021 · Instalări GitHub de organizație** [P1]: Doar organizația autorizantă și membrul Matrix Runner cu grant explicit pot descoperi repo-urile sale.
- **F-022 · Aprobarea aplicației GitHub de către ownerul organizației** [P1]: O cerere în așteptare nu arată repo-uri private și afișează cine poate aproba.
- **F-023 · Sincronizare la revocarea accesului** [P0]: Un repo eliminat din instalare dispare, iar joburile neîncepute pentru acesta nu mai pornesc.
- **F-024 · Import declanșat de un webhook verificat** [P1]: Același eveniment autentic de build este procesat o singură dată.
- **F-025 · Integrare GitHub Actions prin OIDC** [P1]: Un workflow permis poate depune o versiune fără secret static al utilizatorului.
- **F-026 · Status check Matrix Runner în GitHub** [P1]: Checkul deschis de build primește rezultatul testului potrivit, nu al altui commit.
- **F-027 · Import dintr-un workflow desemnat** [P1]: Fișierele altor workflow-uri din același repo nu intră automat în flux.
- **F-028 · GitLab CI ca sursă de build** [P2]: Un proiect GitLab autorizat poate trimite un artifact fără să ofere token de cont frontendului.
- **F-029 · Depozit intern compatibil S3 ca sursă** [P2]: Preluarea funcționează numai din bucketul configurat, cu acces limitat la obiectul aprobat.
- **F-030 · Dry run pentru integrarea CI** [P1]: Verifică identitatea și mappingul buildului fără să consume o sesiune de emulator.

## Guvernanță și echipe

- **F-031 · Invitații pe e-mail verificat, cu expirare** [P1]: Linkul expirat sau utilizat cu altă adresă nu creează membru.
- **F-032 · Rol de auditor numai pentru evenimente** [P2]: Auditorul citește deciziile de acces, nu artefactele, sesiunile sau variabilele.
- **F-033 · Control pe proiect în cadrul echipei** [P1]: Accesul la un proiect nu expune builduri ale altui proiect din aceeași echipă.
- **F-034 · Permis temporar de acces la o mașină** [P1]: Grantul expiră conform serverului chiar dacă developerul lasă pagina deschisă.
- **F-035 · Revizuire periodică a accesului** [P2]: Membrii fără reconfirmare sunt semnalați și pot fi revocați printr-o acțiune verificabilă.
- **F-036 · Aprobare în doi pentru builduri sensibile** [P1]: Autorul buildului nu poate fi și aprobator atunci când politica cere separare.
- **F-037 · Transfer de ownership cu acceptare** [P1]: Echipa păstrează un owner valid; destinatarul trebuie să accepte transferul.
- **F-038 · Acces de urgență cu expirare** [P2]: Activarea limitată în timp lasă un jurnal, iar accesul dispare automat.
- **F-039 · SSO SAML pentru organizații** [P2]: Membrii unei organizații configurate pot fi obligați să folosească furnizorul ei.
- **F-040 · Deprovisionare SCIM** [P2]: Eliminarea din director retrage granturile și blochează cererile noi fără intervenție manuală.

## Flotă și resurse

- **F-041 · Rezervare calendaristică de mașină** [P1]: Două echipe nu pot rezerva același interval exclusiv pe același dispozitiv.
- **F-042 · Limită de concurență per mașină** [P0]: Un runner cu o singură capacitate nu ajunge să execute în paralel.
- **F-043 · Profil de resurse CPU/RAM/disc** [P1]: Un job care depășește bugetul alocat este oprit controlat și are motiv în rezultat.
- **F-044 · Drain cu termen și evidență** [P1]: Un admin stabilește un termen; după el nu pornesc joburi și cele rămase sunt semnalate.
- **F-045 · Pool de mașini dedicat unei echipe** [P1]: Plannerul nu mută un build privat într-un pool neautorizat.
- **F-046 · Carantină automată după eșecuri repetate** [P1]: Runnerul defect iese din rotație după un prag editabil și păstrează motivul.
- **F-047 · Verificare de conflict pe porturi locale** [P1]: Un port ocupat nu perturbă serviciul existent și nu este deschis către internet.
- **F-048 · Monitorizare termică locală** [P2]: Runnerul amână pornirea la un prag de temperatură raportat de sistem.
- **F-049 · Pachet de agent instalabil ca serviciu** [P1]: Instalare și dezinstalare permit rularea fără fereastră deschisă și fără schimbări de firewall.
- **F-050 · Politică de actualizare a imaginilor emulatoarelor** [P2]: Înlocuirea imaginii e limitată la ferestre autorizate și rulează un test de pornire.

## Execuție Android

- **F-051 · Matricea tipurilor de upgrade** [P1]: Același build poate fi verificat ca instalare curată și ca upgrade de la un build de referință.
- **F-052 · Snapshot temporar controlat** [P1]: Putem păstra o stare anonimă de test și o putem șterge fără să afectăm imaginea de bază.
- **F-053 · Resetare permisiuni Android între teste** [P1]: Testul nu moștenește permisiuni runtime de la sesiunea precedentă.
- **F-054 · Control de orientare și rezoluție** [P1]: Parametrii acceptați sunt aplicați și apar în rezultatul sesiunii.
- **F-055 · Scenarii de întrerupere de rețea** [P1]: O simulare locală aplică profilul ales doar emulatorului de test.
- **F-056 · Injectare fixturi de test semnate** [P2]: Numai un set aprobat ajunge la aplicația testată; fișierele sunt curățate ulterior.
- **F-057 · Colectare crash trace nativă** [P1]: Crăparea produce stack trace filtrat, fără conținut din alte procese ale hostului.
- **F-058 · Măsurare timp cold start** [P1]: Operatorul vede percentila și numărul măsurătorilor de pe configurația exactă.
- **F-059 · Verificare ANR în rulări repetate** [P2]: Dacă apare ANR, testul oferă timestampul și numărul de reproduceri.
- **F-060 · Rulare pe dispozitiv fizic înrolat** [P2]: Un dispozitiv aprobat e rezervat sesiunii și nu apare altor echipe.

## Testare și dovezi

- **F-061 · Import și randare rezultate JUnit** [P1]: Rezultatele păstrează testele failed/skipped și legătura cu buildul.
- **F-062 · Browser de diff pentru capturi** [P1]: Abaterile vizuale sunt marcate față de un baseline cu prag explicit.
- **F-063 · Baseline per model și versiune Android** [P1]: O captură de pe un dispozitiv nu actualizează baseline-ul altuia.
- **F-064 · Detecție de teste instabile** [P1]: Un test care alternează pass/fail este separat de eșecurile reproductibile.
- **F-065 · Rerulare doar a testelor eșuate** [P1]: Jobul reia subsetul eșuat fără să consume din nou suita completă.
- **F-066 · Confidențialitate în înregistrarea video a sesiunii** [P2]: Operatorul poate opri captura; ecranul dispare pentru utilizatorii fără acces.
- **F-067 · Note de defect legate de captură** [P1]: Nota salvează referința la secunda și artefactul potrivit, fără să copieze fișierele.
- **F-068 · Baseline de memorie per aplicație** [P2]: O regresie măsurată pe aceeași configurație apare cu prag și variație.
- **F-069 · Probe sintetice de regresie accesibilitate** [P2]: Pipeline-ul detectează controale fără etichetă în scenarii definite.
- **F-070 · Asociere de verdict unui raport de bug** [P1]: Reviewerul poate marca reproductibil/nereproductibil și păstra buildurile comparate.

## Operare și fiabilitate

- **F-071 · Prevenire de starvation între proiecte** [P1]: O coadă saturată dintr-un proiect nu blochează nelimitat celelalte proiecte autorizate.
- **F-072 · Termene per etapă și dead-letter queue** [P1]: Joburile blocate sunt separate cu motiv și nu pornesc în buclă.
- **F-073 · Retry diferențiat după cauză** [P0]: O eroare tranzitorie e reîncercată; o încălcare de politică nu.
- **F-074 · Trasabilitate internă cu correlation ID** [P0]: Upload, job și confirmarea desktop pot fi corelate fără e-mail sau token în log.
- **F-075 · Compatibilitate schemă N/N−1** [P1]: O lansare web nu întrerupe agentul recent existent în fereastra acceptată.
- **F-076 · Copie de siguranță a configurației aprobate** [P2]: O configurație poate fi restaurată într-un mediu de test fără date utilizator sau secrete în export.
- **F-077 · Alertă la creșterea cozii** [P1]: Un prag de așteptare produce o alertă deduplicată, separată de căderea unei mașini.
- **F-078 · Limitare per tenant pentru requesturi** [P0]: O echipă suprasolicitată nu întrerupe accesul altor echipe.
- **F-079 · Măsurare latențe pe etapă** [P1]: Se separă timpul de upload, așteptare, pornire și instalare.
- **F-080 · Teste de întrerupere pentru control plane** [P1]: O cădere controlată nu produce joburi duplicate sau trimise altui tenant.

## Date, confidențialitate și cost

- **F-081 · Quota de spațiu per echipă** [P1]: Un upload care depășește limita este refuzat înainte de consumul stocării.
- **F-082 · Buget lunar de minute de runner** [P1]: Epuizarea bugetului oprește joburile noi, fără să oprească arbitrar joburi active.
- **F-083 · Estimarea costului înainte de job** [P2]: Ecranul arată presupunerile și estimarea, fără să o prezinte drept factură.
- **F-084 · Inventar de date per integrare** [P1]: Adminul vede după tip datele preluate și locul de stocare, fără valori secrete.
- **F-085 · Rezidență configurabilă pentru fișiere** [P2]: Uploadul rămâne în regiunea aprobată sau este refuzat dacă nu există destinație conformă.
- **F-086 · Ștergerea unui proiect cu preflight** [P1]: Admin vede exact numărul fișierelor și joburilor înainte de confirmare; alte proiecte sunt intacte.
- **F-087 · Dovezi de ștergere pentru admin** [P2]: Raportul prezintă ID de operațiune și număr de obiecte șterse, fără conținut.
- **F-088 · Exportul consumului agregat** [P2]: CSV-ul arată minute și stocare pe echipă și zi, fără date de autentificare.
- **F-089 · Separarea datelor private de telemetrie** [P0]: Evenimentele de observabilitate nu conțin nume de repo privat, e-mail sau URL semnat.
- **F-090 · Distribuirea arhivelor de suport cu expirare** [P2]: Destinatarul autorizat pierde accesul la expirare și nu primește secrete.

## Extensii și automatizări

- **F-091 · CLI cu operații strict tipizate** [P1]: CLI poate trimite o versiune și urmări statusul fără să expună comenzi arbitrare de host.
- **F-092 · API idempotent pentru clienți externi** [P1]: Același client și aceeași cheie de idempotency nu creează joburi duplicate, iar payload diferit e refuzat.
- **F-093 · Webhookuri outbound cu semnătură** [P1]: Clientul poate verifica semnătura și ignoră evenimentele replay.
- **F-094 · Integrare Slack pentru verdict** [P2]: Canalul explicit autorizat primește verdictul și un link fără numele repo-ului privat.
- **F-095 · Integrare Jira pentru defect confirmat** [P2]: Ticketul este creat numai după acțiune explicită, cu build identificat și acces corect.
- **F-096 · Sandbox de integrare cu date sintetice** [P1]: Un nou client poate exersa API-ul fără acces sau costuri de producție.
- **F-097 · Variabile non-secrete aprobate per job** [P2]: Numai cheile din allowlist se pot seta dintr-un profil; inputul unui Developer nu le poate suprascrie.
- **F-098 · Scor de capacitate înainte de alocare** [P2]: Plannerul explică alegerea pe baza încărcării și compatibilității, fără detalii despre alte echipe.
- **F-099 · Sincronizare a unei politici declarative** [P2]: Importul unei politici oferă diff și confirmare; versiunile invalide nu se aplică.
- **F-100 · Import audit în SIEM prin export semnat** [P2]: Adminul poate exporta evenimente ordonate și verificabile fără credențiale sau valori private.

## UI: Repo-uri și versiuni

- **UI-01 · Grupare după proiect și sursă**: Secțiunile Releases/Actions nu amestecă fișiere și păstrează numai repo-urile autorizate.
- **UI-02 · Tabel cu coloane configurabile**: Utilizatorul poate ascunde coloane neesențiale, iar pe mobil vede echivalentul într-un card.
- **UI-03 · Filtre vizibile ca etichete demontabile**: Fiecare filtru activ poate fi eliminat individual fără a pierde selecția repo-ului.
- **UI-04 · Vizualizare goală distinctă per cauză**: Lipsa autorizației, lipsa unui repo potrivit și lipsa APK-urilor au conținut și pas următor diferite.
- **UI-05 · Acces direct la detaliul unui build**: Linkul intern reproduce selecția pentru un cont autorizat fără a include tokenul sau numele privat în URL.
- **UI-06 · Stare de încărcare rezervată**: Lista nu sare când apar datele, iar skeleton-urile nu sunt citite ca opțiuni false.
- **UI-07 · Niveluri de încredere ale provenienței**: Insignă plus text explică diferența între verificat, necunoscut și respins.
- **UI-08 · Rezumat compact pentru versiune**: În aceeași privire apar versiunea, platforma, semnatarul și acțiunea recomandată.
- **UI-09 · Panou de detalii fără navigare pierdută**: Închiderea detaliului restaurează rândul, filtrul și poziția de scroll.
- **UI-10 · Eroare de expirare cu pas de recuperare**: Un artifact expirat explică dacă se poate reconstrui și oferă linkul potrivit când este autorizat.

## UI: Echipe și securitate

- **UI-11 · Selector de echipă cu context permanent**: Pagina arată întotdeauna dacă o acțiune privește contul personal sau o echipă.
- **UI-12 · Matrice de roluri cu exemple**: Admin vede ce poate face fiecare tip de membru înainte să salveze rolul.
- **UI-13 · Fișa de acces a developerului**: Pagina Developer afișează clar o singură mașină și singura acțiune permisă.
- **UI-14 · Previzualizarea grantului**: Înainte de salvare apar membrul, rolul și mașina, fără să expună credențiale.
- **UI-15 · Diferențe vizibile la revocare**: Confirmarea indică exact ce pierde membrul, nu doar un mesaj generic.
- **UI-16 · Indicator de invites în așteptare**: Sunt separate invitațiile active, expirate și acceptate, cu mesaje explicite.
- **UI-17 · Traseu spre setările GitHub**: Cardul de integrare distinge sign-in de acces la repo-uri fără să amestece butoanele.
- **UI-18 · Badge pentru acces restrâns sau toate repo-urile**: Eticheta explică și impactul asupra repo-urilor viitoare.
- **UI-19 · Ascunderea controalelor inutile pentru Developer**: Nu apar rute de env/administrare în meniul rolului, dar serverul le blochează oricum.
- **UI-20 · Indiciu de revocare de sesiune**: Un grant retras actualizează interfața fără să afișeze datele vechi după pierderea accesului.

## UI: Mașini și execuții

- **UI-21 · Hartă a etapelor de deployment**: Upload, verificare, coadă, preluare și instalare au stări vizuale separate.
- **UI-22 · Fereastră de pregătire înainte de trimitere**: Rezumă APK, mașina și permisiunea înainte de a crea jobul.
- **UI-23 · Progres în bytes pentru transfer**: Arată cantitatea confirmată, nu procente arbitrare, și include opțiunea de reluare.
- **UI-24 · Stare offline cu marcaj temporal**: Ultimul semnal și ora locală înlocuiesc indicatorul verde atunci când mașina a căzut.
- **UI-25 · Card de capacitate**: CPU/RAM/disc și joburile active se citesc fără să deschizi detalii tehnice.
- **UI-26 · Cronologie de retry**: Încercările automate se disting de acțiunile manuale și se pot inspecta.
- **UI-27 · Comutator de redare a logului**: Auto-scroll se poate opri fără a pierde poziția, cu indicator pentru linii noi.
- **UI-28 · Rezumat al eșecului pe limbaj simplu**: O problemă de compatibilitate indică diferența concretă și ce opțiune o rezolvă.
- **UI-29 · Compararea profilurilor Android într-un panou**: Android, rezoluție și arhitectură sunt vizibile alăturat înainte de test.
- **UI-30 · Dialog de oprire care afișează impactul**: Oprirea arată ce se păstrează și ce se pierde înainte de confirmare.

## UI: Accesibilitate și mobil

- **UI-31 · Navigare mobilă cu secțiunea activă**: La 320 px utilizatorul ajunge la mașini, echipe și versiuni fără scroll orizontal.
- **UI-32 · Ordine de focus coerentă**: Tab urmează ordinea vizuală și nu intră în panouri ascunse.
- **UI-33 · Dialoguri cu focus întors la declanșator**: Escape închide dialogul și restabilește poziția tastaturii.
- **UI-34 · Mesaje de progres pentru cititoare de ecran**: Anunțurile nu repetă fiecare schimbare de procent și indică finalul.
- **UI-35 · Contrast verificat în ambele teme**: Textul, placeholderul și indicatorii de stare respectă pragurile documentate.
- **UI-36 · Indicatoare de stare fără dependență de culoare**: Fiecare semn folosește etichetă și iconografie, nu doar fundal colorat.
- **UI-37 · Acțiuni primare accesibile cu o mână**: Pe mobil, acțiunea curentă rămâne accesibilă fără să acopere inputurile.
- **UI-38 · Validare de formular cu rezumat focalizabil**: Toate erorile apar la câmp și pot fi găsite cu tastatura din rezumat.
- **UI-39 · Tabele utilizabile la zoom 200%**: Conținutul principal rămâne lizibil și fiecare acțiune disponibilă.
- **UI-40 · Fallback pentru nume foarte lungi**: Repo, job și mașină nu rup layout-ul și își păstrează numele complet la cerere.

## UI: Sistem de design și operațiuni

- **UI-41 · Tokens CSS pentru toate stările produsului**: Stările de job și acces reutilizează aceleași culori semantice și spațieri.
- **UI-42 · Pictograme SVG cu reguli uniforme**: Iconițele relevante au aceeași greutate vizuală și etichetă unde altfel sunt ambigue.
- **UI-43 · Șabloane consistente pentru stări goale**: Aceleași reguli structurale, dar text specific fiecărui ecran și unei singure acțiuni.
- **UI-44 · Panou de activitate recentă**: Evenimentele se grupează după zi și produs, cu link la cauza relevantă.
- **UI-45 · Căutare globală strict în date autorizate**: Paleta nu sugerează proiecte, mașini sau repo-uri din afara grantului.
- **UI-46 · Componente testate vizual pe matricea RO/EN**: Niciuna dintre paginile critice nu pierde funcții la textele extinse sau pe dark mode.
- **UI-47 · Notificări inline persistente pentru eșecuri**: Eroarea nu dispare înainte să poată fi citită și are o acțiune de recuperare.
- **UI-48 · Pagină de consum cu unități explicite**: Barele separă minute, stocare și quota; graficele au și tabel accesibil.
- **UI-49 · Selector de mediu cu protecție pentru producție**: Producția este identificată prin text și nu poate fi selectată din greșeală.
- **UI-50 · Pagină de ajutor contextual pe erori de runner**: Linkul deschide articolul exact; acesta nu cere lipirea tokenului sau a logului brut.
