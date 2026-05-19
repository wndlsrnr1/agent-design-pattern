export type Candidate = {
  id: string;
  source: string;
  score: number;
  parentId?: string;
};

export type CandidateStore = {
  list: () => Array<Candidate>;
  save: (candidate: Candidate) => Promise<void>;
};

export type CandidateProposer = (parent: Candidate) => Promise<string>;

export type BenchmarkCandidate = (source: string) => Promise<number>;

export type MinimalEvolutionaryOptimizerOptions = {
  store: CandidateStore;
  propose: CandidateProposer;
  benchmark: BenchmarkCandidate;
  now?: () => number;
};

export type MinimalEvolutionaryOptimizerResult = {
  parent: Candidate;
  candidate: Candidate;
  best: Candidate;
};

export class InMemoryCandidateStore implements CandidateStore {
  readonly #candidates: Array<Candidate>;

  constructor(candidates: Array<Candidate>) {
    this.#candidates = candidates.map((candidate: Candidate): Candidate => ({
      ...candidate,
    }));
  }

  list(): Array<Candidate> {
    return this.#candidates.map((candidate: Candidate): Candidate => ({
      ...candidate,
    }));
  }

  async save(candidate: Candidate): Promise<void> {
    this.#candidates.push({ ...candidate });
  }
}

export function selectBestCandidate(candidates: Array<Candidate>): Candidate {
  if (candidates.length === 0) {
    throw new Error("Candidate store is empty.");
  }

  let best: Candidate = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (candidate.score > best.score) {
      best = candidate;
    }
  }
  return { ...best };
}

export async function runMinimalEvolutionaryOptimizer(
  options: MinimalEvolutionaryOptimizerOptions,
): Promise<MinimalEvolutionaryOptimizerResult> {
  const now: () => number = options.now ?? (() => Date.now());
  const parent: Candidate = selectBestCandidate(options.store.list());
  const source: string = (await options.propose(parent)).trim();
  if (source.length === 0) {
    throw new Error("Candidate proposer returned an empty source.");
  }

  const score: number = await options.benchmark(source);
  const candidate: Candidate = {
    id: `candidate-${now()}`,
    source,
    score,
    parentId: parent.id,
  };
  await options.store.save(candidate);

  return {
    parent,
    candidate,
    best: selectBestCandidate(options.store.list()),
  };
}
