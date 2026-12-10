export interface D1Result<T = unknown> {
  results?: T[];
}

export interface D1Stmt {
  bind(...vals: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = unknown>(): Promise<D1Result<T>>;
  first<T = unknown>(): Promise<T | null>;
}

export interface D1 {
  prepare(sql: string): D1Stmt;
  batch<T = unknown>(statements: D1Stmt[]): Promise<{ results?: T[] }>;
}
