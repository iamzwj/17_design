const visualAsset = /(?:海报|图片|图像|插画|配图|照片|头像|壁纸|效果图|视觉图|宣传图|封面|产品图|主图|表情包|banner|illustration|poster|image|photo)/iu
const deliverableRequest = /^(?:请\s*|麻烦\s*|帮我\s*|给我\s*|为我\s*|能(?:不能|否)\s*|可以\s*|我(?:想要|需要|要)\s*)*(?:直接\s*)?(?:设计|做|制作|生成|画|绘制|出|来|给|发|渲染|改成|做成|转成|转为|create|generate|make|draw|design|render)\s*/iu
const imageEdit = /^(?:请\s*|帮我\s*|把(?:这|那|上面|刚才)(?:一)?张(?:图|照片|图片)\s*)*(?:换|改|调|去掉|去除|移除|擦掉|替换|裁剪|扩图|抠图|修复|锐化|上色|美化|换背景|再来一张|重画|重新生成)/u

const explicitPosterRequest = /^(?:(?:我(?:就)?(?:想要|要)|(?:请\s*)?(?:给我出|给我|发我|出))\s*)?(?:一张|一套|一组)?\s*(?:成品)?海报(?:图|成品)?[。！!]*$/u

export function isChatImageRequest(input, imageCount = 0) {
  const text = input.trim()
  if (!text || /^(?:不要|别|不用|如何|怎么|为什么|什么是)/u.test(text)) return false
  if (/^(?:请\s*|帮我\s*|给我\s*)*(?:写|提供|优化|改写|翻译|分析|描述|解读|找|搜|推荐|列出|看下|识别|提取|总结)/u.test(text) ||
      /(?:生图|生成图片)(?:功能|流程|教程|原理|接口|模型)|(?:生成|写|要|给我)[^，。\n]{0,35}(?:提示词|prompt|文案|设计思路|策划方案)(?:[。！？!?]|$)|(?:做成|转成|转为|生成)\s*(?:html|svg|pptx?|网页|流程图|图表)/iu.test(text)) return false
  if (/^(?:请\s*|帮我\s*)?(?:直接\s*)?生图[。！!\s]*$/u.test(text)) return true
  if (imageCount > 0 && (imageEdit.test(text) || /^(?:请\s*|帮我\s*)?把[^。！？\n]{1,40}(?:换成|改成|调亮|调暗|去掉|裁掉)/u.test(text))) return true
  if (deliverableRequest.test(text) && visualAsset.test(text.replace(deliverableRequest, '').split(/[。；;\n]/u)[0])) return true
  if (/^(?:直接|按(?:上面|这个|刚才)(?:的)?(?:方案|要求)?)\s*(?:出图|生图|生成图片)[。！!\s]*$/u.test(text)) return true
  if (explicitPosterRequest.test(text)) return true
  if (imageCount >= 2 && /^(?:请\s*|帮我\s*)*(?:合并|拼接|拼合)(?:(?:这|这几)?[一二两三四五六\d]+张|这几张|这些)?(?:图|图片|照片)[。！!]?$/u.test(text)) return true
  if (imageCount > 0 && /^(?:请\s*|帮我\s*)*(?:去掉|去除|移除|删除|擦掉)(?:图中|照片里|画面里)?(?:人|人物|行人|路人|背景|水印|文字)[。！!]?$/u.test(text)) return true
  if (/^(?:请\s*|帮我\s*)*(?:用|把|将|根据|参考)[^。！？\n]{1,45}(?:图|照片|素材)[^。！？\n]{0,16}(?:做|制作|生成|设计|拼|合成)[^。！？\n]{0,24}(?:海报|图片|插画|配图|图像)(?:[。！!])?$/u.test(text)) return true
  if (/^(?:请\s*)?(?:帮我\s*|给我\s*|为我\s*|用.+?(?:来|帮我|给我))*(?:生图|画(?!图表|流程图)|绘制|(?:生|生成|制作|做)(?:一[张幅组]|个|一张)?[^。！？\n]{0,24}(?:图片|插画|海报|照片|头像|壁纸|效果图|视觉图|配图|图像))/u.test(text)) return true
  if (/^(?:请\s*)?(?:帮我\s*|给我\s*)?(?:画|生)(?:一张|一幅|一只|一组)[^。！？\n]{1,50}$/u.test(text)) return true
  if (/^(?:请\s*)?(?:给|发)(?:我)?一[张幅组][^。！？\n]{0,30}(?:图片|插画|海报|照片|头像|图像)/u.test(text)) return true
  return /^(?:please\s+)?(?:draw|paint|(?:generate|create|make)\s+(?:me\s+)?(?:an?\s+)?(?:image|illustration|poster|picture|photo))\b/i.test(text)
}

export function chatImagePrompt(input, messages) {
  const followUp = /^(?:请\s*|帮我\s*|把上面(?:的内容)?\s*)*(?:(?:做|改|生成|设计)成|转成|转为)[^。！？\n]*(?:海报|图片|插画|配图|图像)[。！!]?$/u
  if (!followUp.test(input.trim()) && !explicitPosterRequest.test(input.trim()) && !/直接出图|按(?:上面|这个|刚才)|^(?:出图|生图)[。！!]*$/u.test(input.trim())) return input

  const previous = messages.filter(message =>
    ['user', 'assistant'].includes(message.role) &&
    typeof message.content === 'string' && message.content.trim() &&
    !message.content.includes('dalle.text2im') &&
    !followUp.test(message.content.trim()) &&
    !explicitPosterRequest.test(message.content.trim()),
  ).slice(-4)
  if (!previous.length) return input

  const context = previous.map(message =>
    `${message.role === 'user' ? '用户需求' : '已讨论的方案'}：\n${message.content.slice(0, 6000)}`,
  ).join('\n\n')
  return `当前制作要求：${input}\n请依据以下对话制作，保留相关主题、品牌、文案、数字与视觉方向。用户最新明确指定的内容优先。\n\n${context}`
}
