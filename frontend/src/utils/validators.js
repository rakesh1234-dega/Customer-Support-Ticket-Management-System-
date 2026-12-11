const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;
export const PASSWORD_RULE_TEXT =
  'Use 8+ characters with uppercase, lowercase, number, and special character.';

export function validateEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

export function validateStrongPassword(password, label = 'Password') {
  if (!password) {
    return `${label} is required.`;
  }
  if (!STRONG_PASSWORD_REGEX.test(password)) {
    return `${label} must be 8+ characters and include uppercase, lowercase, number, and special character.`;
  }
  return '';
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  }
  return errors;
}

export function validateRegisterForm({
  name,
  email,
  password,
  confirmPassword,
  phone,
}) {
  const errors = {};
  if (!name || name.trim().length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const pwError = validateStrongPassword(password);
  if (pwError) {
    errors.password = pwError;
  }
  if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (phone && phone.trim().length > 0 && phone.trim().length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }
  return errors;
}

export function validateChangePasswordForm({
  currentPassword,
  newPassword,
  confirmNewPassword,
}) {
  const errors = {};
  if (!currentPassword) {
    errors.currentPassword = 'Current password is required.';
  }
  const pwError = validateStrongPassword(newPassword, 'New password');
  if (pwError) {
    errors.newPassword = pwError;
  } else if (newPassword === currentPassword) {
    errors.newPassword = 'New password must be different from your current password.';
  }
  if (newPassword !== confirmNewPassword) {
    errors.confirmNewPassword = 'Passwords do not match.';
  }
  return errors;
}

export function validateForgotPasswordForm({
  email,
  newPassword,
  confirmNewPassword,
}) {
  const errors = {};
  if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const pwError = validateStrongPassword(newPassword, 'New password');
  if (pwError) {
    errors.newPassword = pwError;
  }
  if (newPassword !== confirmNewPassword) {
    errors.confirmNewPassword = 'Passwords do not match.';
  }
  return errors;
}

export function validateTicketForm({ subject, description, category, priority }) {
  const errors = {};
  const trimmedSubject = (subject || '').trim();
  const trimmedDescription = (description || '').trim();

  if (trimmedSubject.length < 5 || trimmedSubject.length > 150) {
    errors.subject = 'Subject must be between 5 and 150 characters.';
  }
  if (trimmedDescription.length < 10 || trimmedDescription.length > 5000) {
    errors.description = 'Description must be between 10 and 5000 characters.';
  }
  if (!category) {
    errors.category = 'Please select a category.';
  }
  if (!priority) {
    errors.priority = 'Please select a priority.';
  }
  return errors;
}

export function validateEmployeeForm({ name, email, password, phone }) {
  const errors = {};
  if (!name || name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }
  if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const pwError = validateStrongPassword(password, 'Temporary password');
  if (pwError) {
    errors.password = pwError;
  }
  if (phone && phone.trim().length > 0 && phone.trim().length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }
  return errors;
}

export function validateUserEditForm({ name, email, phone, role }) {
  const errors = {};
  if (!name || name.trim().length < 2 || name.trim().length > 80) {
    errors.name = 'Name must be between 2 and 80 characters.';
  }
  if (!validateEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (phone && phone.trim().length > 0 && (phone.trim().length < 7 || phone.trim().length > 20)) {
    errors.phone = 'Phone number must be between 7 and 20 characters.';
  }
  if (!role) {
    errors.role = 'Role is required.';
  }
  return errors;
}

export function validateResolutionForm(solution) {
  if (!solution || solution.trim().length < 10) {
    return 'Please provide clear resolution details (at least 10 characters).';
  }
  return '';
}

export function validateCommentForm(message) {
  if (!message || message.trim().length < 1) {
    return 'Please enter a message before sending.';
  }
  return '';
}
