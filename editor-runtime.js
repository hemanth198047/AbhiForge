import {editor,languages} from 'monaco-editor/editor/editor.api'
import * as javascript from 'monaco-editor/languages/definitions/javascript/javascript'
import * as typescript from 'monaco-editor/languages/definitions/typescript/typescript'
import * as python from 'monaco-editor/languages/definitions/python/python'
import * as java from 'monaco-editor/languages/definitions/java/java'
import * as html from 'monaco-editor/languages/definitions/html/html'
import * as css from 'monaco-editor/languages/definitions/css/css'
for(const [id,syntax] of Object.entries({javascript,typescript,python,java,html,css})){
 languages.register({id})
 languages.setMonarchTokensProvider(id,syntax.language)
 languages.setLanguageConfiguration(id,syntax.conf)
}
self.MonacoEnvironment={getWorker:()=>new Worker('dist/worker.js')}
export {editor}
import '@xterm/xterm/css/xterm.css'
