import { skillDisplayName } from './skillDisplayName.js'
import ComposerSelect from './ComposerSelect.jsx'
import './generationSkills.css'
export default function GenerationSkillPicker({ target, state, label }) {
  return <div className="generation-skill-picker" onPointerDown={() => { void state.reload() }}>
    <ComposerSelect label={label || (target === 'chat' ? '对话 Skill' : target === 'video' ? '生视频 Skill' : '生图 Skill')} icon="spark" value={state.id} placeholder="Skill" options={[...(target === 'chat' ? [] : [{ value: '', label: '不使用 Skill' }]), ...state.skills.map((s) => ({ value: s.id, label: skillDisplayName(s.title) })), ...(state.id && !state.selected ? [{ value: state.id, label: state.loading ? '正在加载 Skill…' : '所选 Skill 暂不可用' }] : [])]} onChange={state.select} footer={state.error || (state.id?.startsWith('external-') && !state.selected && !state.loading) ? <p role="alert">{state.error || state.unavailableReason || '本机缺少 Skill 文件，请到发现 Skill → 已安装重新下载。'}</p> : target === 'chat' && state.id ? <button type="button" onClick={() => state.select('')}>取消选择</button> : null}/>
  </div>
}
