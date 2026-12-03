// Same lists as the server (server/src/utils/activityLog.js)
export const LOG_ENTITIES = ['user', 'room', 'application', 'tenant', 'payment', 'report', 'setting']
export const LOG_ACTIONS = [
  'login', 'login_failed', 'logout', 'register',
  'create', 'update', 'delete',
  'submit', 'approve', 'decline', 'move_in', 'move_out',
  'mark_paid', 'generate', 'export',
]
