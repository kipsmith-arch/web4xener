/**
 * Mock AI reply samples for useChatStream.
 *
 * Contains `<<cluster:N>>` markers for store linkage testing (AC6).
 * Round-robin selection via getNextSampleReply() ensures test
 * reproducibility — each call returns a predictable sequence.
 *
 * @module chat-sample-replies
 */

/** @type {string[]} */
export const SAMPLE_REPLIES = [
  '该任务包含 12 个 cluster。其中 cluster <<cluster:3>> 显示 T 细胞特征，置信度 0.87。相邻 cluster <<cluster:4>> 注释为自然杀伤细胞。',
  'cluster <<cluster:0>> 注释为 mesophyll 细胞，最佳同源基因在参考物种中为 AT1G12345。',
  '当前选中 cluster <<cluster:5>> — 表皮细胞，该 cluster 的 top-2 ratio 为 0.82，建议进行细分分析。',
  'cluster <<cluster:2>> 的注释置信度为 0.65（中置信度），建议检查其 top-2 候选细胞类型的权重差异。',
]

let _replyIndex = 0

/**
 * Return the next sample reply (round-robin).
 * @returns {string}
 */
export function getNextSampleReply () {
  const reply = SAMPLE_REPLIES[_replyIndex % SAMPLE_REPLIES.length]
  _replyIndex++
  return reply
}

/**
 * Reset the round-robin index (for tests).
 */
export function resetReplyIndex () {
  _replyIndex = 0
}
