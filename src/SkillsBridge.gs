/**
 * SkillsBridge.gs — Interface to the my-skills submodule (STUB).
 *
 * The my-skills repository does not exist yet. Until it is wired in as
 * a git submodule under /skills, this file returns a deterministic mock
 * so the rest of the pipeline (compose -> doc -> drive -> send) can be
 * exercised end-to-end.
 *
 * Future contract (no behavioural changes outside this file when wired):
 *
 *   callSkill(skillName, payload) -> { content: string, metadata: object }
 *
 * Known skill names that will exist in my-skills:
 *   - bannerizer
 *   - das-presenter
 *   - technolog
 *   - review-master
 *   - blog-writer
 */

/**
 * Calls a skill from the my-skills submodule.
 * @param {string} skillName - one of: bannerizer, das-presenter, technolog,
 *                             review-master, blog-writer, etc.
 * @param {object} payload - skill-specific input
 * @returns {{content:string, metadata:object}}
 */
function callSkill(skillName, payload) {
  if (!skillName) {
    throw new Error('callSkill: skillName is required');
  }
  var safePayload = payload || {};
  var brief = safePayload.brief || '';
  var context = safePayload.context || '';
  var task = safePayload.task || '';

  // Mock content has the same shape DocBuilder expects, so the
  // doc-building pipeline can be tested without my-skills present.
  var mockContent = [
    '# ' + (task || 'Skill output placeholder'),
    '',
    'Skills bridge not connected — my-skills submodule pending.',
    '',
    '## Brief',
    brief || '(empty brief)',
    '',
    '## Context',
    context || '(no extra context)',
    '',
    '## Notes',
    '- Skill requested: ' + skillName,
    '- Replace this stub once /skills is initialized as a submodule.',
    '- See SkillsBridge.gs for the future contract.'
  ].join('\n');

  return {
    content: mockContent,
    metadata: {
      skill: skillName,
      stub: true,
      generated_at: new Date().toISOString(),
      note: 'Skills bridge not connected — my-skills submodule pending'
    }
  };
}
