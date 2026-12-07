# Matrix Runner: 50 propuneri de funcții

**Scop:** de la găsirea unui build Android la testarea lui pe o mașină autorizată, cu un traseu clar când ceva nu merge.
**Cum se citește:** P0 = următorul flux complet de test; P1 = productivitate; P2 = extindere după stabilizarea MVP-ului.
O funcție e „gata” când criteriul ei poate fi demonstrat. „În PR” înseamnă implementare în branch, nu publicare.
Inventarul nu numără funcții deja disponibile, precum loginul de bază sau căutarea brută în Releases.

## Cont și acces

| # | Prioritate | Funcție | Criteriu de acceptare |
|---|---|---|---|
| 01 | P0 · În PR | Continuare OAuth către contul existent | Coliziunea Google/GitHub cere metoda inițială; același e-mail verificat păstrează UID-ul și adaugă noul provider. |
| 02 | P0 | Alerte de conectare noi, opționale | Prima conectare de pe un dispozitiv nou trimite o notificare fără IP sau informații excesive. |
| 03 | P0 | Deconectarea unui provider | Elimină providerul ales numai dacă rămâne o metodă de acces utilizabilă și confirmarea este recentă. |
| 04 | P1 | Istoric de securitate | Utilizatorul vede cronologic modificări de acces, fără tokenuri sau conținut de autentificare. |
| 05 | P1 | Închiderea altor sesiuni | Sesiunile autorizate anterior trebuie să se autentifice din nou după revocare. |
| 06 | P1 | Export de date personale | Se descarcă numai datele contului autentificat, într-un format documentat, fără secrete sau datele altcuiva. |
| 07 | P1 · În PR | Densitate a interfeței | Afișarea compactă reduce spațiul pe cont fără să micșoreze țintele de apăsare. |
| 08 | P1 · În PR | Text mărit | Setarea mărește tipografia și păstrează navigarea funcțională la 320 px. |
| 09 | P1 · În PR | Reducerea animațiilor | Alegerea explicită oprește tranzițiile și scrollul animat fără să schimbe preferința sistemului. |
| 10 | P2 | Roluri în echipă | Invitația cu rol de vizualizare nu permite asocierea mașinilor sau schimbarea setărilor. |

## Repo-uri și builduri

| # | Prioritate | Funcție | Criteriu de acceptare |
|---|---|---|---|
| 11 | P0 | Reluarea configurării după instalarea GitHub App | La întoarcere, contul cere autentificare dacă e necesar, apoi verifică selecția și oferă pasul lipsă. |
| 12 | P0 · În PR | Filtru după fișier sau tag | O căutare filtrează rezultatele deja încărcate, fără alt apel GitHub, iar golirea afișează din nou toate rezultatele. |
| 13 | P0 | Indicator de compatibilitate Android | Un APK inspectat arată arhitecturile ABI și API minim fără a fi executat. |
| 14 | P0 | Amprentă de integritate | SHA-256 calculat înainte de instalare corespunde binarului descărcat și poate fi copiat. |
| 15 | P1 | Repo-uri favorite | Repo-urile fixate apar primele doar pentru contul care le-a fixat. |
| 16 | P1 | Comparare de două builduri | Se pot compara pe același ecran versiunea, dimensiunea, commitul și metadatele disponibile. |
| 17 | P1 | Numărătoare până la expirarea Actions | Artefactul arată termenul local și avertizează când mai sunt sub 24 de ore. |
| 18 | P1 | Deduplicare între Releases și Actions | Două fișiere cu același SHA-256 apar ca un singur build cu două proveniențe. |
| 19 | P1 | Mapare build la commit | Un rezultat oferă linkuri spre commit și execuția exactă a workflow-ului. |
| 20 | P2 | Notificare pentru build din repo urmărit | Un build eligibil nou declanșează cel mult o alertă per utilizator și versiune. |

## Mașini și agent desktop

| # | Prioritate | Funcție | Criteriu de acceptare |
|---|---|---|---|
| 21 | P0 | Asociere prin cod unic | Codul expiră, se folosește o singură dată și leagă mașina de contul corect. |
| 22 | P0 | Stare bazată pe ultimul semnal | O mașină fără semnal recent nu apare „online”; interfața arată când a răspuns ultima dată. |
| 23 | P0 | Dezasociere imediată | După dezasociere, agentul existent nu mai poate raporta sau primi sarcini. |
| 24 | P0 | Verificare preliminară a mediului | Agentul raportează versiunea Docker, virtualizarea și spațiul disponibil, fără a expune porturi publice. |
| 25 | P0 | Dashboard al capacităților reale | Sistemul de operare, agentul și imaginile Android disponibile provin din semnalul mașinii, nu din valori statice. |
| 26 | P1 | Etichete de mașini | Filtrul după etichetă arată numai mașinile contului, cu rezultate predictibile. |
| 27 | P1 | Redenumire din cont | Numele prietenos se schimbă în lista contului fără a schimba identitatea agentului. |
| 28 | P1 | Blocarea noilor sarcini în mentenanță | Mașina termină sarcinile active, dar nu acceptă sarcini noi până la reactivare. |
| 29 | P1 | Test periodic de disponibilitate | Alertele sunt deduplicate și reapar numai la o schimbare reală de stare. |
| 30 | P2 | Canal de actualizare a agentului | Se publică semnătura versiunii; agentul respinge pachetul alterat sau nesemnat. |

## Sesiuni și verificare Android

| # | Prioritate | Funcție | Criteriu de acceptare |
|---|---|---|---|
| 31 | P0 | Instalare de test din build și mașină selectate | Instalează un APK autorizat pe un runner asociat; confirmă rezultatul sau afișează eroarea. |
| 32 | P0 | Coada sarcinilor | Sarcinile afișează stări reale; reluarea unei cereri nu creează al doilea job. |
| 33 | P0 | Oprire de sesiune | Doar proprietarul poate opri sesiunea, iar resursele sunt eliberate. |
| 34 | P0 | Curățare după sesiune | Următoarea sesiune nu vede fișierele sau starea aplicației din rularea anterioară. |
| 35 | P1 | Alegerea profilului Android | O sesiune poate folosi un nivel API acceptat; profilul incompatibil este refuzat înainte de pornire. |
| 36 | P1 | Jurnal filtrabil al unei sesiuni | Poți filtra după nivel și exporta jurnalul numai cu date permise și secrete mascate. |
| 37 | P1 | Captură de ecran din emulator | Captura rămâne accesibilă doar proprietarului sesiunii și se poate șterge. |
| 38 | P1 | Șablon de smoke-test | Un set scurt de pași expliciți poate fi reluat pe un alt build autorizat. |
| 39 | P1 | Raport comparativ de rulare | Compară două sesiuni și evidențiază diferența dintre instalare, lansare și test. |
| 40 | P2 | Matrice de rulare Android | Același build rulează pe două configurații alese, cu rezultate separate și limită de paralelism. |

## Exploatare, Docker și suport

| # | Prioritate | Funcție | Criteriu de acceptare |
|---|---|---|---|
| 41 | P0 · În PR | Checklist de instalare cu progres | Bifările sunt explicite, rămân în browser și pot fi resetate. |
| 42 | P0 | Pagină de stare cu verificări reale | Indicatorii de front-end și autentificare provin din verificări datate, nu din text promoțional. |
| 43 | P1 | Preferințe de notificare pe tip | Alertele opționale pot fi activate separat pentru builduri, mașini și sesiuni; retragerea este respectată. |
| 44 | P1 | Export al diagnosticelor pentru suport | Înainte de copiere, utilizatorul vede datele incluse; cheile, parolele și tokenurile sunt excluse. |
| 45 | P1 | Ghiduri filtrabile după problemă | Căutarea găsește instrucțiuni relevante fără să afișeze datele contului. |
| 46 | P1 | Retenție configurabilă a rezultatelor | Ștergerea automată elimină datele după termen, iar interfața spune ce păstrează. |
| 47 | P2 | Înregistrarea unei imagini Docker aprobate | Numai o imagine explicit permisă și fixată la digest poate fi lansată în mediu izolat. |
| 48 | P2 | Variabile secrete pentru un mediu | Valorile se stochează protejat, nu mai apar în UI după salvare și nu ajung în jurnale. |
| 49 | P2 | Acces de rețea configurat per serviciu | Rețeaua e restricționată implicit; doar destinațiile aprobate pot fi accesate de o sarcină. |
| 50 | P2 | Revenire la o versiune anterioară | Poți reveni la digestul anterior aprobat fără să dezvălui valorile secrete sau să modifici alte medii. |

## Ordinea recomandată

1. Finalizează primul test cu un singur repo selectat și un build real.
2. Asociază o mașină, verifică heartbeat și execută o instalare izolată de la cap la coadă.
3. Adaugă filtrare, notificări și raportare doar după ce sesiunea de bază e repetabilă.
4. Amână containerele generale și rolurile de echipă până sunt verificate izolarea, revocarea și costurile.
