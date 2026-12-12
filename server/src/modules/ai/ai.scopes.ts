/** These scopes accept only identities resolved from req.user by the caller.
 * No client-selected student or parent id is needed by the AI endpoint. */
export const ownStudentWhere = (authenticatedStudentId: string) => ({ studentId: authenticatedStudentId });
export const linkedChildrenWhere = (authenticatedParentId: string) => ({ parentId: authenticatedParentId });
export const assignedClassWhere = (authorizedClassIds: string[]) => ({ classId: { in: authorizedClassIds } });
