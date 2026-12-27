import {editor,languages} from 'monaco-editor/editor/editor.api'
import * as javascript from 'monaco-editor/languages/definitions/javascript/javascript'
import * as typescript from 'monaco-editor/languages/definitions/typescript/typescript'
import * as python from 'monaco-editor/languages/definitions/python/python'
import * as java from 'monaco-editor/languages/definitions/java/java'
import * as html from 'monaco-editor/languages/definitions/html/html'
import * as css from 'monaco-editor/languages/definitions/css/css'
import * as rust from 'monaco-editor/languages/definitions/rust/rust'
import * as go from 'monaco-editor/languages/definitions/go/go'
import * as csharp from 'monaco-editor/languages/definitions/csharp/csharp'
import * as markdown from 'monaco-editor/languages/definitions/markdown/markdown'
import * as sql from 'monaco-editor/languages/definitions/sql/sql'
import * as shell from 'monaco-editor/languages/definitions/shell/shell'
import * as xml from 'monaco-editor/languages/definitions/xml/xml'
import * as yaml from 'monaco-editor/languages/definitions/yaml/yaml'
for(const [id,syntax] of Object.entries({javascript,typescript,python,java,html,css,rust,go,csharp,markdown,sql,shell,xml,yaml})){
 languages.register({id})
 languages.setMonarchTokensProvider(id,syntax.language)
 languages.setLanguageConfiguration(id,syntax.conf)
}
self.MonacoEnvironment={getWorker:()=>new Worker('dist/worker.js')}
export {editor}
import '@xterm/xterm/css/xterm.css'
