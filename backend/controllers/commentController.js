const commentService = require('../services/commentService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getComments = asyncHandler(async (req, res) => {
  const data = await commentService.getComments(req.params.id, req.user);
  return sendSuccess(res, 200, 'Comments retrieved successfully.', data);
});

const addComment = asyncHandler(async (req, res) => {
  const data = await commentService.addComment(req.params.id, req.body, req.files, req.user);
  return sendSuccess(res, 201, 'Comment added successfully.', data);
});

const editComment = asyncHandler(async (req, res) => {
  const data = await commentService.editComment(
    req.params.id,
    req.params.commentId,
    req.body.message,
    req.user
  );
  return sendSuccess(res, 200, 'Comment updated successfully.', data);
});

const deleteComment = asyncHandler(async (req, res) => {
  const data = await commentService.deleteComment(req.params.id, req.params.commentId, req.user);
  return sendSuccess(res, 200, 'Comment deleted successfully.', data);
});

module.exports = { getComments, addComment, editComment, deleteComment };
