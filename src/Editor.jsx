import React, { createContext, useContext } from 'react';
import { BlockNoteSchema, defaultBlockSpecs, filterSuggestionItems } from '@blocknote/core';
import { createReactBlockSpec, getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/mantine/style.css';
import { AudioLines, Columns2, Headphones, List, Music2, Plus, Type } from 'lucide-react';
import {harmonyNames,patterns} from './practice-ideas.mjs';
import { maxPracticeBars, localMedia, rangeFor } from './model.mjs';
import { rangeLabel } from './Practice.jsx';

const EditorLesson = createContext(null);
const blockMenu = [
  {type:'paragraph', title:'Text', icon:Type},
  {type:'bulletListItem', title:'Bullet', icon:List},
  {type:'listening', title:'Listening', icon:Headphones},
  {type:'columns', title:'Two columns', icon:Columns2},
  {type:'score', title:'Score excerpt', icon:Music2},
  {type:'keyWarmup', title:'Key and chords', icon:Music2},
  {type:'idea', title:'Accompanied pattern', icon:Music2},
  {type:'practice', title:'Play-along', icon:AudioLines},
  {type:'track', title:'Audio track', icon:Headphones},
  {type:'video', title:'Teaching video', icon:Headphones},
  {type:'scoreViewer', title:'Full score viewer', icon:Music2},
  {type:'engravedExcerpt', title:'MusicXML excerpt', icon:Music2},
];
const numbers = end => Array.from({length:end}, (_,index) => index + 1);

function EditorField({label, value, onChange, multiline = false}) {
  return (
    <label className="field">
      <span>{label}</span>
      {multiline
        ? <textarea value={value} rows={2} onChange={event => onChange(event.target.value)} />
        : typeof value === 'boolean' ? <input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)} />
        : <input value={value} type={typeof value === 'number' ? 'number' : 'text'} step="any"
          onChange={event => onChange(typeof value === 'number' ? Number(event.target.value) : event.target.value)} />}
    </label>
  );
}

function EditRange({block, editor, hasAudio}) {
  const lesson = useContext(EditorLesson);
  const props = block.props;
  const unit = lesson.rangeUnit || 'call';
  const set = fields => editor.updateBlock(block, {props: {...props, ...fields}});
  const ends = from => lesson.measures.slice(from - 1, from + maxPracticeBars(lesson) - 1)
    .filter(measure => measure.group === lesson.measures[from - 1].group).map(measure => measure.number);
  function changeStart(from) {
    set({from, to:Math.min(Math.max(from, props.to), ends(from).at(-1))});
  }
  const measures = rangeFor(lesson, props);
  return (
    <div className="block-form" contentEditable={false}>
      <div className="block-form-title">
        {hasAudio ? <AudioLines size={16} /> : <Music2 size={16} />}
        {hasAudio ? 'Play-along' : 'Score excerpt'}
        <span>{rangeLabel(props, unit)}</span>
      </div>
      {!lesson.rangeUnit && <div className="edit-score-strip">
        {measures.map(item => <img key={item.number} src={localMedia(item.image)} alt={'Notation for ' + unit + ' ' + item.number} />)}
      </div>}
      <div className="range-fields">
        <label className="field"><span>First {unit}</span>
          <select value={props.from} onChange={event => changeStart(Number(event.target.value))}>
            {numbers(lesson.measures.length).map(bar => <option key={bar}>{bar}</option>)}
          </select>
        </label>
        <label className="field"><span>Last {unit}</span>
          <select value={props.to} onChange={event => set({to:Number(event.target.value)})}>
            {ends(props.from).map(bar => <option key={bar}>{bar}</option>)}
          </select>
        </label>
        {hasAudio && <label className="field"><span>Count-in</span>
          <select value={props.countIn} onChange={event => set({countIn:Number(event.target.value)})}>
            <option value={0}>None</option>
            <option value={2}>2 clicks</option>
            <option value={4}>4 clicks</option>
            <option value={8}>8 clicks</option>
          </select>
        </label>}
      </div>
      {hasAudio && <EditorField label="Playing cue" value={props.cue} onChange={cue => set({cue})} multiline />}
    </div>
  );
}

function EditTextProps({block, editor, title, children}) {
  const props = block.props;
  return (
    <div className="block-form" contentEditable={false}>
      <div className="block-form-title">{title}</div>
      {children.map(([field, label, multiline]) => <EditorField key={field} label={label}
        value={props[field]} onChange={value => editor.updateBlock(block, {props:{...props, [field]:value}})}
        multiline={multiline} />)}
    </div>
  );
}

const createRangeBlock = (type, hasAudio) => createReactBlockSpec({
  type,
  content:'none',
  propSchema:{from:{default:1}, to:{default:3}, ...(hasAudio ? {countIn:{default:4}, cue:{default:''}} : {})},
}, {render: props => <EditRange {...props} hasAudio={hasAudio} />});

const createListening = createReactBlockSpec({
  type:'listening', content:'none',
  propSchema:{label:{default:''}, url:{default:''}, timestamps:{default:''}, cue:{default:''}, linkLabel:{default:''}, previewUrl:{default:''}, previewStart:{default:0}, previewEnd:{default:0}},
}, {render: props => <EditTextProps {...props} title="Listening">
  {[['label','Recording title'],['url','Recording link'],['timestamps','Listening times'],['cue','What to listen for',true],['linkLabel','Link label'],['previewUrl','Audio preview URL'],['previewStart','Loop start (seconds)'],['previewEnd','Loop end (seconds)']]}
</EditTextProps>});

const createColumns = createReactBlockSpec({
  type:'columns', content:'none',
  propSchema:{leftTitle:{default:''}, leftText:{default:''}, rightTitle:{default:''}, rightText:{default:''}},
}, {render: props => <EditTextProps {...props} title="Two columns">
  {[['leftTitle','Left heading'],['leftText','Left text',true],['rightTitle','Right heading'],['rightText','Right text',true]]}
</EditTextProps>});

function mediaBlock(type, title, defaults, fields) {
  const propSchema = Object.fromEntries(Object.entries(defaults).map(([field, value]) => [field, {default:value}]));
  return createReactBlockSpec({type, content:'none', propSchema}, {
    render: props => <EditTextProps {...props} title={title}>{fields}</EditTextProps>,
  })();
}

function EditStudy({block,editor}) {
  const {studies={}}=useContext(EditorLesson);
  const study=studies[block.props.piece];
  const set=fields=>editor.updateBlock(block,{props:{...block.props,...fields}});
  return <div className="block-form" contentEditable={false}>
    <label className="field">Étude<select value={block.props.piece} onChange={event=>{
      const piece=studies[event.target.value];
      const part=Object.keys(piece.parts)[0];
      set({piece:piece.id,part,cue:piece.parts[part].cue});
    }}>{Object.values(studies).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
    {study && <label className="field">Phrase<select value={block.props.part} onChange={event=>{
      const part=event.target.value;set({part,cue:study.parts[part].cue});
    }}>{Object.entries(study.parts).map(([id,part])=><option key={id} value={id}>{part.title}</option>)}</select></label>}
    <EditorField label="Playing cue" value={block.props.cue} onChange={cue=>set({cue})} multiline />
  </div>;
}

const schema = BlockNoteSchema.create({
  blockSpecs:{
    paragraph:defaultBlockSpecs.paragraph,
    heading:defaultBlockSpecs.heading,
    bulletListItem:defaultBlockSpecs.bulletListItem,
    columns:createColumns(),
    listening:createListening(),
    score:createRangeBlock('score', false)(),
    practice:createRangeBlock('practice', true)(),
    keyWarmup:mediaBlock('keyWarmup','Key and chords',{tonic:'D',scale:'Mixolydian',changes:'D7|G7|D7|A7',firstBar:1,phraseScore:'',from:1,to:4,cue:'Play the scale over home, then follow the roots and thirds.'},[['tonic','Alto tonic'],['scale','Scale'],['changes','Alto changes · separate bars with |'],['firstBar','Starting bar'],['cue','Playing cue',true]]),
    chorusChart:mediaBlock('chorusChart', 'Chorus chart', {cue:''}, [['cue','Playing cue',true]]),
    study:createReactBlockSpec({type:'study',content:'none',propSchema:{
      piece:{default:''},part:{default:'full'},cue:{default:''}
    }},{render:EditStudy})(),
    idea:createReactBlockSpec({type:'idea',content:'none',propSchema:{
      harmony:{default:'blues-i'},pattern:{default:'tones'},bpm:{default:96},cue:{default:''}
    }},{render:({block,editor})=>{
      const field = (key,value)=>editor.updateBlock(block,{props:{...block.props,[key]:value}});
      return <div className="block-form" contentEditable={false}>
        {[[harmonyNames,'harmony','Harmony'],[patterns,'pattern','Pattern']].map(([options,key,label])=>
          <label className="field" key={key}>{label}<select value={block.props[key]} onChange={e=>field(key,e.target.value)}>
            {Object.entries(options).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>)}
        <EditorField label="Tempo" value={block.props.bpm} onChange={v=>field('bpm',v)} />
        <EditorField label="Playing cue" value={block.props.cue} onChange={v=>field('cue',v)} />
      </div>;
    }})(),
    track:mediaBlock('track', 'Audio track', {file:'', label:'', cue:'', embed:'', startAt:0, stopAt:0, continuesInChapter:false},
      [['file','Local file'],['label','Track title'],['cue','Listening cue',true],['embed','Suno embed URL'],
       ['startAt','Excerpt start in seconds'],['stopAt','Excerpt end in seconds'],['continuesInChapter','Keep Suno playing through this chapter']]),
    video:mediaBlock('video', 'Teaching video', {label:'', url:'', cue:''},
      [['label','Video title'],['url','YouTube embed URL'],['cue','What to watch for',true]]),
    engravedExcerpt:mediaBlock('engravedExcerpt', 'MusicXML excerpt', {file:'', label:'', from:1, to:2, complete:false},
      [['file','Local MusicXML file'],['label','Description'],['from','First measure'],['to','Last measure'],['complete','Fit complete passage']]),
    scoreViewer:mediaBlock('scoreViewer', 'Full score viewer', {file:'', label:'', cue:''},
      [['file','Local MusicXML file'],['label','Score title'],['cue','Reading cue',true]]),
  },
});

export default function LessonEditor({slide, lesson, setTitle, setBlocks, addSlide, moveSlide, mayMove, removeSlide}) {
  const editor = useCreateBlockNote({schema, initialContent:slide.blocks.length ? slide.blocks : undefined}, [slide.id]);
  const firstStudy=Object.values(lesson.studies ?? {})[0];
  const menu=firstStudy ? [...blockMenu,{type:'study',title:'Scored étude',icon:Music2}] : blockMenu;
  const newBlock=type=>type==='study' ? {type,props:{piece:firstStudy.id,part:'full',cue:firstStudy.parts.full.cue}} : {type};
  function insert(type) {
    const anchor = editor.document.at(-1);
    editor.insertBlocks([newBlock(type)], anchor, 'after');
  }

  function slashItems(query) {
    const builtIn = getDefaultReactSlashMenuItems(editor);
    const custom = menu.filter(item => !['paragraph','bulletListItem'].includes(item.type)).map(item => ({
      title:item.title,
      icon:<item.icon size={18} />,
      group:'Lesson blocks',
      onItemClick:() => {
        const at = editor.getTextCursorPosition().block;
        if (at.type === 'paragraph' && (!at.content || at.content.length === 0)) {
          editor.updateBlock(at, newBlock(item.type));
        } else {
          editor.insertBlocks([newBlock(item.type)], at, 'after');
        }
      },
    }));
    return Promise.resolve(filterSuggestionItems([...builtIn, ...custom], query));
  }

  return (
    <aside className="editor-panel" aria-label="Block editor">
      <div className="panel-heading">
        <h2>Edit slide</h2>
        <button className="quiet-button" onClick={addSlide}><Plus size={16} /> Slide</button>
      </div>
      <EditorField label="Slide title" value={slide.title} onChange={setTitle} />
      <EditorLesson.Provider value={lesson}>
        <BlockNoteView
          editor={editor}
          theme="light"
          slashMenu={false}
          onChange={() => setBlocks(editor.document)}
        >
          <SuggestionMenuController triggerCharacter="/" getItems={slashItems} />
        </BlockNoteView>
      </EditorLesson.Provider>
      <details className="add-menu">
        <summary><Plus size={17} /> Add block</summary>
        <div>
          {menu.map(item => <button key={item.type} onClick={event => {
            insert(item.type);
            event.currentTarget.closest('details').open = false;
          }}><item.icon size={16} /> {item.title}</button>)}
        </div>
      </details>
      <div className="slide-arrange">
        <button className="quiet-button" onClick={() => moveSlide(-1)} disabled={!mayMove(-1)}>Move up</button>
        <button className="quiet-button" onClick={() => moveSlide(1)} disabled={!mayMove(1)}>Move down</button>
        <button className="quiet-button" onClick={removeSlide} disabled={lesson.slides.length === 1}>Remove slide</button>
      </div>
    </aside>
  );
}
