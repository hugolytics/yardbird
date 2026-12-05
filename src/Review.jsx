import React, { useEffect, useState } from 'react';
import { Check, MessageCircle, MessageSquarePlus } from 'lucide-react';
import { blockName } from './Blocks.jsx';
import { formatTime } from './Practice.jsx';
import { rangeFor, reviewTarget } from './model.mjs';

export function ReviewPanel({project, slide, selected, select, onPost, onResolve, saving}) {
  const [message, setMessage] = useState('');
  const [showResolved, setShowResolved] = useState(false);
  const target = selected ? reviewTarget(project.lesson, selected).block : undefined;
  const comments = project.comments.filter(item => item.slideId === slide.id && (showResolved || item.status === 'open'));
  const resolvedCount = project.comments.filter(item => item.slideId === slide.id && item.status === 'resolved').length;
  const canPost = Boolean(message.trim() && target) && !saving;
  const bars = target && ['score','practice'].includes(target.type) ? rangeFor(project.lesson, target.props) : [];
  const pinnedBar = bars.find(bar => bar.number === selected?.bar);
  const unit = project.lesson.rangeUnit === 'bar' ? 'bar' : 'call';
  const unitLabel = unit === 'bar' ? 'Bar' : 'Call';

  useEffect(() => setMessage(''), [selected?.slideId, selected?.blockId]);

  async function submit(event) {
    event.preventDefault();
    if (canPost && await onPost({...selected, text:message})) setMessage('');
  }

  return (
    <aside className="review-panel" aria-label="Private review">
      <div className="panel-heading"><h2>Review</h2><span className="local-tag">Private</span></div>
      {target ? (
        <form className="comment-form" onSubmit={submit}>
          <p className="pin-label"><MessageSquarePlus size={17} /> {blockName(target)}{pinnedBar ? ' · ' + unitLabel + ' ' + pinnedBar.number + ' · ' + formatTime(pinnedBar.start) : ''}</p>
          {bars.length > 0 && <label className="field"><span>Pin to</span>
            <select value={selected.bar ?? ''} onChange={event => select({...selected, bar:event.target.value ? Number(event.target.value) : null})}>
              <option value="">Whole block</option>
              {bars.map(bar => <option key={bar.number} value={bar.number}>{unitLabel} {bar.number} · {formatTime(bar.start)}</option>)}
            </select>
          </label>}
          <label className="field"><span>Comment</span>
            <textarea rows={3} value={message} placeholder="What should change here?" onChange={event => setMessage(event.target.value)} maxLength={2000} />
          </label>
          <button type="submit" className="solid-button" disabled={!canPost}>Pin comment</button>
        </form>
      ) : (
        <p className="review-hint">Pick a comment marker on the slide or the + by a {unit}.</p>
      )}
      <div className="thread-heading">
        <h3>On this slide</h3>
        {resolvedCount > 0 && <button className="quiet-button" onClick={() => setShowResolved(!showResolved)}>
          {showResolved ? 'Hide resolved' : 'Show resolved (' + resolvedCount + ')'}
        </button>}
      </div>
      {comments.length === 0 && <p className="empty-thread">No {showResolved ? '' : 'open '}comments on this slide.</p>}
      {comments.map(comment => {
        const block = reviewTarget(project.lesson, comment).block;
        const rangeStillIncludesBar = comment.bar == null || (
          block && ['practice','score'].includes(block.type) && comment.bar >= block.props.from && comment.bar <= block.props.to
        );
        return (
          <article className="thread" key={comment.id}>
            <button className="thread-target" disabled={!block} onClick={() => select({
              slideId:comment.slideId, blockId:comment.blockId, bar:rangeStillIncludesBar ? comment.bar : null,
            })}>
              {comment.status === 'resolved' ? <Check size={16} /> : <MessageCircle size={16} />}
              {block ? blockName(block) : 'Block removed'}{comment.bar && ' · ' + unitLabel + ' ' + comment.bar}
            </button>
            <p>{comment.text}</p>
            {!rangeStillIncludesBar && block && <p className="target-note">That {unit} has moved outside this block’s current range.</p>}
            {comment.resolution ? <p className="resolution"><Check size={15} /> {comment.resolution}</p> :
              <button className="quiet-button" onClick={() => onResolve(comment.id)} disabled={saving}>Mark resolved</button>}
          </article>
        );
      })}
    </aside>
  );
}
