export type OpportunitySignalNode = { id: string; type: string; label: string; description: string | null; confidence: string };
export type OpportunitySignalEdge = { sourceId: string; targetId: string; type: string; motivation: string | null; relevance: number; approved: boolean };
export type OpportunitySignalSkill = { name: string; category: string; currentLevel: number; targetLevel: number };
export type ExistingOpportunity = { name: string; status: string };
type OpportunityConnection = { type: string; motivation: string | null; relevance: number };
type OpportunityCandidate = {
  key: string;
  title: string;
  angle: string;
  evidence: { id: string; label: string; type: string }[];
  rationale: string;
  experiment: string;
  skillGap: string | null;
  score: number;
  scoreExplanation: string[];
  evidenceStrength: "strong" | "moderate";
  connection: OpportunityConnection | null;
  connections: OpportunityConnection[];
};

const TRUSTED = new Set(["DECLARED", "VERIFIED", "MANUAL"]);
const normalize = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const pairKey = (a: string, b: string) => [a, b].sort().join("::");
function clip(value: string | null | undefined, max = 180) {
  const clean = (value || "").trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + "…" : clean;
}

export function buildOpportunityCandidates(allNodes: OpportunitySignalNode[], allEdges: OpportunitySignalEdge[], skills: OpportunitySignalSkill[], existing: ExistingOpportunity[]) {
  const nodes = allNodes.filter(node => TRUSTED.has(node.confidence) && node.label.trim());
  const byId = new Map(nodes.map(node => [node.id, node]));
  const approvedEdges = allEdges.filter(edge => edge.approved === true && byId.has(edge.sourceId) && byId.has(edge.targetId));
  const edgeByPair = new Map(approvedEdges.map(edge => [pairKey(edge.sourceId, edge.targetId), edge]));
  const skillByName = new Map(skills.map(skill => [normalize(skill.name), skill]));
  const existingNames = new Set(existing.map(item => normalize(item.name)));
  const candidates: OpportunityCandidate[] = [];
  const add = (a: OpportunitySignalNode, b: OpportunitySignalNode, mode: string) => {
    const approvedEdge = edgeByPair.get(pairKey(a.id, b.id));
    const connected = Boolean(approvedEdge);
    const skillNode = a.type === "SKILL" ? a : b.type === "SKILL" ? b : null;
    const interest = ["INTEREST", "CURIOSITY"].includes(a.type) ? a : ["INTEREST", "CURIOSITY"].includes(b.type) ? b : null;
    const problem = a.type === "PROBLEM" ? a : b.type === "PROBLEM" ? b : null;
    const goalOrProject = ["GOAL", "PROJECT"].includes(a.type) ? a : ["GOAL", "PROJECT"].includes(b.type) ? b : null;
    let title = "", angle = "", rationale = "", experiment = "";
    if (mode === "skill-problem" && skillNode && problem) {
      title = `Testare una soluzione per: ${clip(problem.label, 65)}`; angle = "Problema × competenza";
      rationale = `Hai indicato il problema «${clip(problem.label, 100)}» e la competenza «${clip(skillNode.label, 80)}». È un punto di partenza concreto per verificare se questa capacità può contribuire a risolverlo.`;
      experiment = `Descrivi il problema a 3 persone che lo vivono e verifica se una piccola prova basata su «${clip(skillNode.label, 60)}» risolve una parte misurabile.`;
    } else if (mode === "interest-skill" && skillNode && interest) {
      title = `Micro-progetto su ${clip(interest.label, 55)}`; angle = "Interesse × competenza";
      rationale = `L'interesse «${clip(interest.label, 90)}» incontra la competenza dichiarata «${clip(skillNode.label, 80)}». Puoi testare una realizzazione piccola senza assumere che l'interesse equivalga già a esperienza.`;
      experiment = `Dedica 90 minuti a un prototipo o contenuto dimostrativo che unisca «${clip(interest.label, 50)}» e «${clip(skillNode.label, 50)}»; valuta il risultato con una persona del pubblico interessato.`;
    } else if (mode === "interest-problem" && interest && problem) {
      title = `Esplorare l'intersezione: ${clip(interest.label, 45)} + ${clip(problem.label, 45)}`; angle = "Interesse × problema";
      rationale = `Hai segnalato interesse per «${clip(interest.label, 80)}» e attenzione al problema «${clip(problem.label, 80)}». La relazione è ancora da dimostrare: prima serve validare che il pubblico percepisca davvero il problema.`;
      experiment = "Confronta 3-5 esempi reali e parla con 3 potenziali utenti per capire se questi due temi si incontrano in un bisogno concreto.";
    } else if (mode === "project-goal" && goalOrProject) {
      const other = a.id === goalOrProject.id ? b : a;
      title = `Esperimento per avanzare: ${clip(goalOrProject.label, 65)}`; angle = "Progetto × obiettivo";
      rationale = `Il tuo elemento «${clip(goalOrProject.label, 90)}» può essere messo in relazione con «${clip(other.label, 80)}». Il collegamento suggerisce un esperimento di avanzamento, non prova ancora che sia la priorità migliore.`;
      experiment = "Definisci un risultato verificabile da completare in una settimana e il criterio che ti farà decidere se proseguire.";
    } else return;
    const matchedSkill = skillNode ? skillByName.get(normalize(skillNode.label)) : undefined;
    const skillGap = matchedSkill && matchedSkill.targetLevel > matchedSkill.currentLevel ? `La competenza «${matchedSkill.name}» è al livello ${matchedSkill.currentLevel}/5 rispetto al tuo obiettivo ${matchedSkill.targetLevel}/5.` : null;
    const connections = approvedEdge ? [{ type: approvedEdge.type, motivation: approvedEdge.motivation, relevance: approvedEdge.relevance }] : [];
    const scoreExplanation = ["Due segnali personali dichiarati o verificati", ...(approvedEdge ? [`Connessione approvata (${approvedEdge.type})${approvedEdge.motivation ? `: ${clip(approvedEdge.motivation, 140)}` : ""}`, `Rilevanza assegnata alla connessione: ${Math.round(approvedEdge.relevance * 100)}%`] : ["Nessuna connessione approvata: la relazione tra i segnali resta un'ipotesi da verificare"]), ...(matchedSkill ? [`Livello competenza registrato: ${matchedSkill.currentLevel}/5`] : [])];
    const relevanceBonus = approvedEdge ? Math.round(Math.max(0, Math.min(1, approvedEdge.relevance)) * 10) : 0;
    const score = Math.min(100, 40 + (connected ? 25 : 0) + relevanceBonus + (matchedSkill ? 10 : 0) + (skillNode ? 10 : 0));
    const key = [a.id, b.id].sort().join(":") + ":" + mode;
    if (existingNames.has(normalize(title)) || candidates.some(candidate => candidate.key === key)) return;
    candidates.push({ key, title, angle, evidence: [a,b].map(node => ({id:node.id,label:node.label,type:node.type})), rationale, experiment, skillGap, score, scoreExplanation, evidenceStrength: connected ? "strong" : "moderate", connection: connections[0] ?? null, connections });
  };

  for (let i=0;i<nodes.length;i++) for (let j=i+1;j<nodes.length;j++) {
    const a=nodes[i], b=nodes[j], types=[a.type,b.type].sort().join("+");
    if (types==="PROBLEM+SKILL") add(a,b,"skill-problem");
    else if (types==="INTEREST+SKILL" || types==="CURIOSITY+SKILL") add(a,b,"interest-skill");
    else if (types==="INTEREST+PROBLEM" || types==="CURIOSITY+PROBLEM") add(a,b,"interest-problem");
    else if (types==="GOAL+PROJECT") add(a,b,"project-goal");
  }

  // Discover higher-order opportunities only when three trusted signals form
  // a connected subgraph through at least two user-approved relationships.
  // This avoids manufacturing a narrative from three merely co-occurring facts.
  const seenTriads = new Set<string>();
  for (let i = 0; i < approvedEdges.length; i++) {
    for (let j = i + 1; j < approvedEdges.length; j++) {
      const first = approvedEdges[i], second = approvedEdges[j];
      const shared = [first.sourceId, first.targetId].find(id => id === second.sourceId || id === second.targetId);
      if (!shared) continue;
      const ids = [...new Set([first.sourceId, first.targetId, second.sourceId, second.targetId])];
      if (ids.length !== 3) continue;
      const keyBase = [...ids].sort().join(":");
      if (seenTriads.has(keyBase)) continue;
      seenTriads.add(keyBase);
      const signals = ids.map(id => byId.get(id)).filter((node): node is OpportunitySignalNode => Boolean(node));
      if (signals.length !== 3) continue;
      const interest = signals.find(node => ["INTEREST", "CURIOSITY"].includes(node.type));
      const skillNode = signals.find(node => node.type === "SKILL");
      const problem = signals.find(node => node.type === "PROBLEM");
      const projectOrGoal = signals.find(node => node.type === "PROJECT") ?? signals.find(node => node.type === "GOAL");
      let title = "", angle = "", rationale = "", experiment = "";
      if (interest && skillNode && problem) {
        title = `Validare ${clip(interest.label, 38)} per risolvere ${clip(problem.label, 48)}`;
        angle = "Interesse × competenza × problema";
        rationale = `Tre segnali indipendenti convergono: il tuo interesse per «${clip(interest.label, 70)}», la competenza «${clip(skillNode.label, 70)}» e il problema «${clip(problem.label, 70)}». Almeno due relazioni approvate collegano questi elementi. È una direzione più circostanziata, non una prova di domanda o di successo.`;
        experiment = `Crea una dimostrazione minima che applichi «${clip(skillNode.label, 45)}» al problema «${clip(problem.label, 55)}» in un contesto legato a «${clip(interest.label, 45)}». Mostrala a 3 persone del target e registra feedback e un criterio di successo prima di proseguire.`;
      } else if (projectOrGoal && skillNode && signals.some(node => node.type === "GOAL" || node.type === "PROJECT") && signals.some(node => node.type === "GOAL" || node.type === "PROJECT") && signals.some(node => node.id !== projectOrGoal.id && node.type === (projectOrGoal.type === "PROJECT" ? "GOAL" : "PROJECT"))) {
        const companion = signals.find(node => node.id !== projectOrGoal.id && (node.type === "GOAL" || node.type === "PROJECT"));
        if (!companion) continue;
        title = `Accelerare ${clip(projectOrGoal.label, 48)} con ${clip(skillNode.label, 38)}`;
        angle = "Progetto × obiettivo × competenza";
        rationale = `Il progetto/obiettivo «${clip(projectOrGoal.label, 70)}» è collegato a «${clip(companion.label, 70)}» e alla competenza «${clip(skillNode.label, 70)}» tramite relazioni approvate. Puoi testare se questa competenza riduce un ostacolo concreto nel percorso.`;
        experiment = `Dedica una sessione di 90 minuti a un'attività del progetto che richieda «${clip(skillNode.label, 55)}». Definisci prima un risultato osservabile e verifica se avvicina l'obiettivo «${clip(companion.label, 55)}».`;
      } else continue;

      const triadKey = keyBase + ":triad";
      if (existingNames.has(normalize(title)) || candidates.some(candidate => candidate.key === triadKey)) continue;
      const triadConnections = [pairKey(signals[0].id, signals[1].id), pairKey(signals[0].id, signals[2].id), pairKey(signals[1].id, signals[2].id)]
        .map(pair => edgeByPair.get(pair)).filter((edge): edge is OpportunitySignalEdge => Boolean(edge));
      if (triadConnections.length < 2) continue;
      const connectionDetails = triadConnections.map(edge => ({ type: edge.type, motivation: edge.motivation, relevance: edge.relevance }));
      const strongest = [...connectionDetails].sort((a,b) => b.relevance-a.relevance)[0];
      const matchedSkill = skillNode ? skillByName.get(normalize(skillNode.label)) : undefined;
      const skillGap = matchedSkill && matchedSkill.targetLevel > matchedSkill.currentLevel ? `La competenza «${matchedSkill.name}» è al livello ${matchedSkill.currentLevel}/5 rispetto al tuo obiettivo ${matchedSkill.targetLevel}/5.` : null;
      const averageRelevance = triadConnections.reduce((sum, edge) => sum + Math.max(0, Math.min(1, edge.relevance)), 0) / triadConnections.length;
      const score = Math.min(100, 65 + Math.round(averageRelevance * 20) + (matchedSkill ? 10 : 0));
      const scoreExplanation = [
        "Tre segnali personali dichiarati, verificati o manualmente confermati",
        `${triadConnections.length} relazioni approvate collegano i tre segnali`,
        ...triadConnections.map(edge => `Relazione approvata (${edge.type}) · rilevanza ${Math.round(edge.relevance * 100)}%${edge.motivation ? ` · ${clip(edge.motivation, 120)}` : ""}`),
        ...(matchedSkill ? [`Livello competenza registrato: ${matchedSkill.currentLevel}/5`] : []),
        "Il punteggio misura la coerenza delle evidenze, non la probabilità di successo."
      ];
      candidates.push({
        key: triadKey, title, angle,
        evidence: signals.map(node => ({ id: node.id, label: node.label, type: node.type })),
        rationale, experiment, skillGap, score, scoreExplanation,
        evidenceStrength: "strong", connection: strongest, connections: connectionDetails,
      });
    }
  }

  return candidates.sort((a,b)=>b.score-a.score || a.title.localeCompare(b.title)).slice(0,8);
}
