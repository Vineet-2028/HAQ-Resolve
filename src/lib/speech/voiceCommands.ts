export type VoiceControlCommand = "stop" | "end" | "resume" | "repeat" | "back" | "next" | "correct" | "help" | "change_route";

function normalize(text: string): string {
  return text.toLocaleLowerCase("hi-IN").replace(/[.,!?।"'“”‘’]/g, " ").replace(/\s+/g, " ").trim();
}

/** Exact, context-neutral control phrases; ordinary pension statements pass through. */
export function parseVoiceControlCommand(text: string): VoiceControlCommand | null {
  const value = normalize(text);
  if (!value) return null;

  if (/^(बातचीत बंद करो|बातचीत समाप्त करो|कॉल खत्म करो|end conversation|end the conversation)$/.test(value)) return "end";
  if (/^(फिर से शुरू करो|बातचीत फिर शुरू करो|जारी रखो|फिर शुरू करें|resume|resume conversation|continue conversation)$/.test(value)) return "resume";
  if (/^(रुको|रुकिए|बस|एक मिनट|stop|pause|hold on|ek minute)$/.test(value)) return "stop";
  if (/^(फिर से बोलो|दोबारा समझाओ|फिर से सुनाओ|दोबारा बताओ|repeat|say that again|repeat that)$/.test(value)) return "repeat";
  if (/^(वापस जाओ|पिछला कदम|पीछे जाओ|go back|previous step|back)$/.test(value)) return "back";
  if (/^(अगला कदम|आगे बताओ|अगला|next|next step|आगे बढ़ो)$/.test(value)) return "next";
  if (/^(सुधार करना है|एक सुधार|मेरी बात सुधारें|correct|i need to correct something)$/.test(value)) return "correct";
  if (/^(मदद करो|और सहायता चाहिए|विस्तार से समझाओ|help|more help|explain more)$/.test(value)) return "help";
  if (/^(दूसरा तरीका बताओ|वेबसाइट नहीं चला सकता|कोई और रास्ता|another way|change route)$/.test(value)) return "change_route";
  return null;
}
