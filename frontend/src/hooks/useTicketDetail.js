import { useCallback, useEffect, useState } from 'react';
import { ticketService } from '../services/ticketService';
import { useToast } from './useToast';

export function useTicketDetail(ticketId) {
  const { showToast } = useToast();
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [resolution, setResolution] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);
  const [removingFileId, setRemovingFileId] = useState('');

  const fetchDetail = useCallback(async () => {
    if (!ticketId) return;
    setLoading(true);
    setError('');
    try {
      const [detailData, commentData] = await Promise.all([
        ticketService.getTicketById(ticketId),
        ticketService.getComments(ticketId),
      ]);
      setTicket(detailData.ticket || detailData);
      setActivities(detailData.activities || []);
      setResolution(detailData.resolution || null);
      setComments(commentData.comments || commentData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const addComment = async (payload, files = []) => {
    setCommentSubmitting(true);
    try {
      await ticketService.addComment(ticketId, payload, files);
      showToast(payload?.isInternal ? 'Internal team note posted.' : 'Comment posted.', 'success');
      await fetchDetail();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setCommentSubmitting(false);
    }
  };

  const editComment = async (commentId, message) => {
    try {
      await ticketService.editComment(ticketId, commentId, message);
      showToast('Comment updated.', 'success');
      await fetchDetail();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const deleteComment = async (commentId) => {
    try {
      await ticketService.deleteComment(ticketId, commentId);
      showToast('Comment removed.', 'info');
      await fetchDetail();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const uploadAttachments = async (files) => {
    setUploadingAttachments(true);
    try {
      await ticketService.uploadAttachments(ticketId, files);
      showToast('Attachment(s) uploaded.', 'success');
      await fetchDetail();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setUploadingAttachments(false);
    }
  };

  const deleteAttachment = async (fileId) => {
    setRemovingFileId(fileId);
    try {
      await ticketService.deleteAttachment(ticketId, fileId);
      showToast('Attachment removed.', 'info');
      await fetchDetail();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setRemovingFileId('');
    }
  };

  return {
    ticket,
    comments,
    activities,
    resolution,
    loading,
    error,
    setError,
    reload: fetchDetail,
    commentSubmitting,
    uploadingAttachments,
    removingFileId,
    addComment,
    editComment,
    deleteComment,
    uploadAttachments,
    deleteAttachment,
  };
}
