import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { ROLES, TICKET_STATUS } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import { validateCommentForm } from '../../utils/validators';
import { AlertBanner } from '../common/AlertBanner';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { MessageSquareIcon } from '../common/Icons';
import { AttachmentList, AttachmentPicker } from './AttachmentSection';

export function CommentThread({
  comments = [],
  ticketStatus,
  isDeleted = false,
  onAddComment,
  onEditComment,
  onDeleteComment,
  isSubmitting = false,
  canComment = true,
}) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');

  const [staffList, setStaffList] = useState([]);
  const [selectedMentions, setSelectedMentions] = useState([]);
  const [mentionQuery, setMentionQuery] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editMessage, setEditMessage] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingCommentId, setDeletingCommentId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isClosed = ticketStatus === TICKET_STATUS.CLOSED || isDeleted;
  const isStaffUser = user?.role === ROLES.EMPLOYEE || user?.role === ROLES.ADMIN;

  useEffect(() => {
    if (!isStaffUser) return;
    let active = true;
    userService
      .getMentionableStaff()
      .then((res) => {
        if (active) setStaffList((res.users || []).filter((s) => s._id !== user?._id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isStaffUser, user?._id]);

  const handleMessageChange = (val) => {
    setMessage(val);
    if (isStaffUser) {
      const match = val.match(/(?:^|\s)@([^\s@]*)$/);
      setMentionQuery(match ? match[1].toLowerCase() : '');
    }
  };

  const handleInsertMention = (staffMember) => {
    const updatedMsg = message.replace(/(^|\s)@[^\s@]*$/, `$1@${staffMember.name} `);
    setMessage(updatedMsg);
    setMentionQuery('');
    setSelectedMentions((prev) =>
      prev.some((m) => m._id === staffMember._id) ? prev : [...prev, staffMember]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateCommentForm(message);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    const payload = {
      message: message.trim(),
      isInternal: isStaffUser ? isInternal : false,
      mentions: isStaffUser ? selectedMentions.map((m) => m._id) : undefined,
    };
    const success = await onAddComment?.(payload, files);
    if (success !== false) {
      setMessage('');
      setIsInternal(false);
      setFiles([]);
      setSelectedMentions([]);
      setMentionQuery('');
    }
  };

  const startEdit = (comment) => {
    setEditingId(comment._id);
    setEditMessage(comment.message);
    setEditError('');
  };

  const handleSaveEdit = async (commentId) => {
    const err = validateCommentForm(editMessage);
    if (err) {
      setEditError(err);
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      const ok = await onEditComment?.(commentId, editMessage.trim());
      if (ok !== false) {
        setEditingId(null);
        setEditMessage('');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCommentId) return;
    setDeleting(true);
    try {
      const ok = await onDeleteComment?.(deletingCommentId);
      if (ok !== false) {
        setDeletingCommentId(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  const showMentionSuggestions =
    isStaffUser && /(?:^|\s)@[^\s@]*$/.test(message) && staffList.length > 0;
  const filteredStaff = showMentionSuggestions
    ? staffList.filter(
        (s) =>
          s.name.toLowerCase().includes(mentionQuery) ||
          s.email.toLowerCase().includes(mentionQuery)
      )
    : [];

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">Comments & Communication ({comments.length})</h3>
      </div>
      <div className="card-body">
        {!comments.length ? (
          <EmptyState
            icon={<MessageSquareIcon size={20} />}
            title="No comments yet"
            description="Messages between customer and support team will appear here."
          />
        ) : (
          <div className="comment-list">
            {comments.map((comment) => {
              const role = comment.user?.role;
              const isStaffAuthor = role === ROLES.EMPLOYEE || role === ROLES.ADMIN;
              const isAuthor = comment.user?._id === user?._id;
              const canEdit = isAuthor && !isClosed && Boolean(onEditComment);
              const canDelete =
                (isAuthor || user?.role === ROLES.ADMIN) &&
                (!isClosed || user?.role === ROLES.ADMIN) &&
                Boolean(onDeleteComment);

              return (
                <div
                  key={comment._id}
                  className={`comment-bubble ${isStaffAuthor ? 'is-staff' : ''}`}
                  style={
                    comment.isInternal
                      ? {
                          background: '#fffbeb',
                          borderColor: '#fcd34d',
                        }
                      : undefined
                  }
                >
                  <div className="comment-header">
                    <div className="comment-author">
                      <span>{comment.user?.name || 'User'}</span>
                      {role ? (
                        <span className={`badge ${isStaffAuthor ? 'badge-primary' : 'badge-neutral'}`}>
                          {role}
                        </span>
                      ) : null}
                      {comment.isInternal ? (
                        <span className="badge badge-warning">Internal Team Note</span>
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span className="comment-time">
                        {formatDateTime(comment.createdAt)}
                        {comment.editedAt ? ' (edited)' : ''}
                      </span>
                      {canEdit && editingId !== comment._id ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '0.15rem 0.45rem', fontSize: '0.72rem' }}
                          onClick={() => startEdit(comment)}
                        >
                          Edit
                        </button>
                      ) : null}
                      {canDelete && editingId !== comment._id ? (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ padding: '0.15rem 0.45rem', fontSize: '0.72rem' }}
                          onClick={() => setDeletingCommentId(comment._id)}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {editingId === comment._id ? (
                    <div className="form-stack" style={{ marginTop: '0.5rem' }}>
                      <textarea
                        rows={2}
                        className={`form-control ${editError ? 'has-error' : ''}`}
                        value={editMessage}
                        onChange={(e) => setEditMessage(e.target.value)}
                        disabled={savingEdit}
                      />
                      {editError ? <span className="form-error">{editError}</span> : null}
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveEdit(comment._id)}
                          disabled={savingEdit}
                        >
                          {savingEdit ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingId(null)}
                          disabled={savingEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="comment-body">{comment.message}</div>
                      {comment.mentions?.length > 0 ? (
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                          {comment.mentions.map((m) => (
                            <span
                              key={m._id || m}
                              className="badge badge-info"
                              style={{ fontSize: '0.7rem', textTransform: 'none' }}
                            >
                              @{m.name || m.email}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {comment.attachments?.length > 0 ? (
                        <AttachmentList attachments={comment.attachments} />
                      ) : null}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {canComment ? (
          isClosed ? (
            <AlertBanner
              type="info"
              message="This ticket is closed or archived. New comments are disabled."
            />
          ) : (
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="form-group" style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label htmlFor="ticket-comment" className="form-label" style={{ marginBottom: 0 }}>
                    {isInternal ? 'Add Internal Team Note (Hidden from Customer)' : 'Add a Reply'}
                  </label>
                  {isStaffUser ? (
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        color: isInternal ? '#b45309' : 'var(--color-text-secondary)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isInternal}
                        onChange={(e) => setIsInternal(e.target.checked)}
                        disabled={isSubmitting}
                      />
                      <span>Internal Note (Team Only)</span>
                    </label>
                  ) : null}
                </div>
                <textarea
                  id="ticket-comment"
                  rows={3}
                  className={`form-control ${error ? 'has-error' : ''}`}
                  placeholder={
                    isInternal
                      ? 'Write a private note for team (type @ to mention a teammate)...'
                      : isStaffUser
                        ? 'Write an update (type @ to mention a teammate)...'
                        : 'Write an update or question...'
                  }
                  value={message}
                  onChange={(e) => handleMessageChange(e.target.value)}
                  disabled={isSubmitting}
                  style={isInternal ? { background: '#fffbeb', borderColor: '#f59e0b' } : undefined}
                />

                {filteredStaff.length > 0 ? (
                  <div
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-bg-surface)',
                      boxShadow: 'var(--shadow-md)',
                      padding: '0.35rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.35rem',
                      marginTop: '0.35rem',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', alignSelf: 'center', padding: '0 0.25rem' }}>
                      Mention:
                    </span>
                    {filteredStaff.slice(0, 6).map((staffMember) => (
                      <button
                        key={staffMember._id}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleInsertMention(staffMember)}
                      >
                        @{staffMember.name} ({staffMember.role})
                      </button>
                    ))}
                  </div>
                ) : null}

                {selectedMentions.length > 0 ? (
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.35rem', alignItems: 'center' }}>
                    <span className="form-hint">Mentioning:</span>
                    {selectedMentions.map((m) => (
                      <span key={m._id} className="badge badge-info" style={{ textTransform: 'none', display: 'inline-flex', gap: '0.3rem', alignItems: 'center' }}>
                        @{m.name}
                        <button
                          type="button"
                          onClick={() => setSelectedMentions((prev) => prev.filter((item) => item._id !== m._id))}
                          style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, fontWeight: 700 }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

                {error ? <span className="form-error">{error}</span> : null}
              </div>

              <AttachmentPicker
                files={files}
                onChange={setFiles}
                disabled={isSubmitting}
                label="Attach Files to Reply (Optional)"
              />

              <div>
                <button
                  type="submit"
                  className={`btn ${isInternal ? 'btn-secondary' : 'btn-primary'}`}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Sending...'
                    : isInternal
                      ? 'Post Internal Note'
                      : 'Post Comment'}
                </button>
              </div>
            </form>
          )
        ) : null}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deletingCommentId)}
        title="Remove Comment"
        message="Are you sure you want to remove this comment from the thread?"
        confirmLabel="Remove"
        confirmVariant="danger"
        isSubmitting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingCommentId(null)}
      />
    </div>
  );
}
