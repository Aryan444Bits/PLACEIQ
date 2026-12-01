const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const normalizeInstitution = (institution) => String(institution || '').trim().toLowerCase();

export const scopeMatchesStudent = (scopes = [], profile) => {
  if (!profile?.institution) return false;
  const institution = normalizeInstitution(profile.institution);
  return scopes.some((scope) => (
    normalizeInstitution(scope.institution) === institution
      && (!scope.branches?.length || scope.branches.includes(profile.branch))
      && (!scope.batches?.length || scope.batches.includes(profile.batch))
  ));
};

export const driveMatchesScope = (scopes = [], drive) => {
  if (!drive?.institution) return false;
  const institution = normalizeInstitution(drive.institution);
  return scopes.some((scope) => {
    if (normalizeInstitution(scope.institution) !== institution) return false;
    if (scope.branches?.length) {
      if (!drive.branches?.length || drive.branches.some((branch) => !scope.branches.includes(branch))) return false;
    }
    if (scope.batches?.length) {
      if (!drive.batches?.length || drive.batches.some((batch) => !scope.batches.includes(batch))) return false;
    }
    return true;
  });
};

export const studentScopeFilter = (scopes = []) => {
  const usableScopes = scopes.filter((scope) => normalizeInstitution(scope.institution));
  if (!usableScopes.length) return { _id: { $exists: false } };
  return {
    $or: usableScopes.map((scope) => ({
      institution: new RegExp(`^${escapeRegex(scope.institution.trim())}$`, 'i'),
      ...(scope.branches?.length ? { branch: { $in: scope.branches } } : {}),
      ...(scope.batches?.length ? { batch: { $in: scope.batches } } : {}),
    })),
  };
};
