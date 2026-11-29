# LUCINET × LUCINETA · öffentliches GHOST-Zelllabor

Dies ist eine **synthetische, rein lokale Browser-Gegenprobe** des HALVETH Starship Lab. Sie ist eine neue, getrennte JavaScript-Implementierung einfacher Zellregeln, **nicht** die Übertragung oder Fernsteuerung des privaten Bash-/Pi-Projekts.

## Tatsächlich implementiert

- Zwei 22×16-Zellwelten, B3/S23, feste Außenränder und ein wahlweise offenes Kopplungsportal.
- Gleichzeitig zwei Kontrollwelten, die nie miteinander verbunden werden.
- Derselbe deterministische Seed erzeugt denselben Zustand; bekannte Portal-Startzellen sind absichtlich gesetzt und dienen als reproduzierbare Test-Fixierung.
- Besucher können Portal, Zeit, Einzelschritt und Seed steuern. Golden umrandete Plätze markieren Abweichungen zum unverbundenen Kontrolllauf.
- Kein Netzwerkzugriff, keine Cookies, keine persönlichen Daten, keine Wallet-/SSH-/Pi-/Contract-Verbindung, keine eigenständigen Betriebssystemprozesse.

## Gegenprobe und Test

```sh
node --test tests/lucineta-worlds.test.cjs
```

Die Gegenprobe verlangt:
1. Geschlossenes Portal -> dieselben Zellen wie in der isolierten Kontrolle, zu jeder Generation.
2. Offenes Portal -> dokumentierte Geburten in **beiden** Welten bei Generation 1.
3. Gleicher Seed und gleiches Portalverhalten -> reproduzierbarer Verlauf.
4. Portal später schließen -> spätere gegenseitige Signale enden, die bereits entstandene Geschichte wird nicht zurückgedreht.

## Getrennter 3×3-Versuch T− / T+

`tminus-tplus.mjs` ist ein reiner, synthetischer Modellkern neben dem 22×16-Browserlab. Er enumeriert alle 512 binären 3×3-Anfangszustände mit B3/S23 und **bei jedem Schritt dauerhaft totem Außenraum**. T− filtert die zu t1 passenden Vorgänger und die t0-Beobachtung; T+ berechnet für die verbleibenden Zustände eine festgelegte t2-Zielzelle. Der Kern zeigt die vollständige Kandidatenmenge, ein Gegenbeispielpaar bei Zielkonflikt und eine Tabelle aller neun t0-Zellen. Bereits bekannte Zellen sind als nicht erneut verfügbare Probe markiert.

Die einzige zusätzliche Probe ist das Lesen **einer** zuvor bei t0 verdeckt aufgezeichneten Zelle bei t1. Der Auswerter erhält vor der Wahl weder den Archivzustand noch den Messwert. Die Auswahl minimiert die exakte Zahl der Fehler einer optimalen binären Mehrheitsentscheidung **unter der ausdrücklich synthetischen Gleichverteilung über die kompatiblen Anfangszustände**. Strukturzahlen zu nicht getrennten Gegenpaaren brauchen keine Verteilung. Eine Zellablesung ist eine Beobachtung und keine Steuerung; auch die gewählte Probe kann die Zielantwort mehrdeutig lassen.

Aufgabe und Archivablesung werden jeweils einmal aus eigenen Datenfeldern übernommen; Getter werden abgewiesen. Die validierte Zellnummer und der validierte Wert sind genau die Werte, mit denen die anschließende Kandidatenfilterung rechnet.

In diesem ersten Kern gibt es keine Eingabeaktion und keine Störung. Robuste Steuerung, verrauschte Sensoren, gespeicherte Gegenbeispiele und Geschwindigkeitsvergleiche mit anderen Verfahren sind spätere getrennte Fragen.

```sh
node --test tests/lucineta-tminus-tplus.test.cjs
node tools/run-lucineta-tminus-tplus.cjs --out ergebnis.json
node tools/render-lucineta-table.cjs --out probetabelle.md
```

Der zweite Befehl schreibt nur dann eine Datei, wenn der Pfad noch nicht existiert. Die JSON-Ausgabe bindet Modellversion, lokalen Quellstand und Abfragezeit; sie behauptet keinen aktuellen Zustand einer externen Website. Das Test-Orakel verwendet eine unabhängige 2D-Implementierung. Für diesen kleinen vollständigen Raum ist kein Timeout nötig. Es gibt keinen behaupteten allgemeinen Geschwindigkeitsvorteil oder physikalischen Rückwärtsflug.

Die dritte Ausgabe stellt **jede mögliche Antwort beider verfügbaren Probenzellenwerte** als Tabelle dar: Kandidatenzahl, beide Zielwertzahlen, Gewicht unter der deklarierten Gleichverteilung, Mehrheitsentscheidung und Fehlerzahl. Die bereits bekannte t0-Zelle bleibt als nicht wählbar markiert. Bei gleichem Zielwertstand wird deterministisch 0 ausgegeben; die Fehlerzahl ist in diesem Fall für beide Entscheidungen gleich. Das Dokument nennt auch algorithmische Rechen- und Speicherzähler sowie die Kosten der einen Archivablesung. Es verwendet vor der Probenwahl keinen tatsächlichen Archivwert. Es wird nur erzeugt, wenn der Zielpfad noch nicht existiert.

## Bedeutung der Namen

- **LUCINET**: Konstruktionsperspektive, die etwas nach Regeln baut.
- **LUCINETA**: kritische Gegenlesung, die eine Behauptung mit einem Kontrollversuch widerlegen können muss.

Das sind **Prüfrollen**, keine Behauptungen über autonome KI-Personen oder lebendige Computersysteme.

## Grenzen

Die Zahlen sind aus einem zellulären Automaten berechnet. Eine Simulation belegt nicht echte Physik, biologische Entstehung, externe Operator-Sicherheit, Konsensfinalität, FIDO2-Authentisierung oder Echtzeit-Status des Raspberry Pi. Der bereits besprochene URSTERN-/GHOST-Labortest bleibt ein **separates** Belegpaket; dieses Browserlab nutzt keine privaten Belege. Wer eine echte verteilte Ausführung prüfen möchte, muss deren originalen Quellstand und Freigabe-/Ausführungsbelege getrennt inspizieren.

Quelle und Rechte: neue Original-Presentation und Modellcode dieses Website-Repositories, [LICENSES.md](../../LICENSES.md); keine importierten fremden Assets.
