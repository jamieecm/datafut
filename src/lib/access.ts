export function access(role: unknown) {
  const admin = role === "owner" || role === "admin";
  return {
    admin,
    technical: admin || role === "coach",
    profile: admin || role === "player",
  };
}
