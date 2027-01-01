// Stand der Quellenlektüre. Die IDs binden Tabelle, Bildschirm und Arbeitsmappe.
const sources=[
 ['Q1','QUBIQOIN · Repository','https://github.com/qubiqoin/qubiqoin'],
 ['Q2','QUBIQOIN · DNA','https://qubiqoin.org/docs/dna/'],
 ['G1','Genoryn · Dokumentation','https://genoryn.io/docs'],
 ['G2','Genoryn · Genesis','https://genoryn.io/quantum-verification'],
 ['G3','Genoryn · Software','https://github.com/genoryn/genoryn'],
 ['G4','Genoryn · Funktionen','https://genoryn.io/features']
];
const facts=[
 ['Wer darf ausgeben?', 'Jeder Unterzeichner signiert dieselbe Zahlung mit ML-DSA-87 und SLH-DSA-SHAKE-256s. Der Vollknoten verlangt beide Signaturen.', 'Die Dokumentation beschreibt einen zk-STARK als Ausgabenachweis. Die Signaturen eines Softwarepakets haben eine andere Aufgabe.', 'Geht es um die Freigabe einer Zahlung oder um die Herkunft eines Downloads? Die Zahl der Verfahren allein ergibt keine Rangfolge.', 'Q1','G1 G3'],
 ['Was wird sichtbar?', 'Beträge und Adressen stehen laut Projekt im öffentlichen Register. Ein Name hinter der Adresse ergibt sich daraus noch nicht.', 'Laut Dokumentation sind Übertragungen abgeschirmt. Ein öffentlicher Blockzähler verrät daher keinen persönlichen Kontostand.', 'Welche Größe lässt sich von außen ablesen? Hier werden weder Guthaben noch Identitäten aus der Blockhöhe abgeleitet.', 'Q1','G1'],
 ['Was verbindet Bitcoin?', 'Für den Start nennt das Projekt den Hash von Bitcoin-Block 978903 als zeitlichen Bezugspunkt.', 'Der Startblock bezieht sich auf Bitcoin-Block 974438. Den Tausch von GNR und BTC beschreibt das Projekt separat.', 'Ein vergangener Block liefert einen zeitlichen Bezug. Daraus folgen weder laufender Schutz fremder Konten noch eine BTC-Gutschrift beim Schürfen.', 'Q1','G2 G4'],
 ['Was leistet die GPU?', 'Das Projekt nennt KryptoHash und eine Verteilung über Arbeitsanteile. Ein erreichbarer DNA-Knoten allein belegt keine angerechnete Arbeit.', 'Das Projekt nennt KryptoHash v1 für CPU und GPU. Ein Zeitfenster im Plan belegt keinen angenommenen Block.', 'Für eine Leistungsmessung fehlen Geräteprotokolle, angenommene Arbeit und die zugehörigen Buchungen. Der Versuch oben verteilt nur Sekunden.', 'Q1 Q2','G1']
];
if(typeof module!=='undefined')module.exports={sources,facts};
