/* Global Leaderboard configuration for F1 DUEL.
   Defaults to zero-sign-in public cloud storage via textdb.dev so global standings
   work immediately across devices without creating an account. */
window.F1GlobalConfig = {
  provider: "textdb", // "textdb" | "rest" | "supabase" | "none"
  textdbKey: "bgs-nps-f1-duel-global-v1-8c4f2a9d",
  endpointUrl: "",
  supabaseAnonKey: "",
  tableName: "f1_duel_races"
};
