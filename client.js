/**
 * Live trajectory schema above the composer.
 *
 * Client-only DSH bundle. It subscribes to the Conversation's real Trajectory
 * snapshot (not a model-written summary) and draws the current turn as a
 * growing flow: the user request, then one node per assistant step with the
 * tool calls of that step branching underneath. Context/system events stay
 * out of the schema; they remain available in the native Trajectory tab.
 */
window.__ModuleLoader__.load({
  id: 'dsh-sillage',
  factory(require) {
    const React = require('react')
    let createPortal = null
    try { const ReactDOM = require('react-dom'); createPortal = ReactDOM && ReactDOM.createPortal } catch (error) {}
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState, cloneElement } = React
    let MarkdownText = null
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives/client')
      MarkdownText = primitives && primitives.MarkdownText
    } catch (error) {}
    const MARKDOWN_LABELS = {
      code: {
        copyLabel: 'Copier',
        copiedLabel: 'Copié',
        toolbarLabels: {
          codeLabel: 'Code',
          wrapLabel: 'Retour à la ligne',
          unwrapLabel: 'Ne plus retourner à la ligne',
        },
      },
      footnotes: 'Notes',
    }
    const PATH_IMAGES = {
      resolve: (value) => localPathMediaUrl(document.baseURI, value),
    }
    let chatPlacement = true
    const chatPlacementListeners = new Set()
    function subscribeChatPlacement(listener) {
      chatPlacementListeners.add(listener)
      return () => { chatPlacementListeners.delete(listener) }
    }
    function setChatPlacement(value) {
      const next = !!value
      if (next === chatPlacement) return
      chatPlacement = next
      for (const listener of Array.from(chatPlacementListeners)) listener()
    }
    let uiLanguage = 'fr'
    let cotTranslationRemote = null
    let layoutServiceForGraph = null
    const GRAPH_PANEL_ID = 'view-0806c4db-graphe-hindsight'
    const GRAPH_FOCUS_KEY = '@dsh-local/graphe-hindsight/focus'

    const SILLAGE_ENTRY_ID = 'sillage'
    const SILLAGE_DEFAULT_CONFIG = { memorySource: 'auto', hindsightGraph: true, hindsightPanelId: GRAPH_PANEL_ID }
    let sillageConfig = { ...SILLAGE_DEFAULT_CONFIG }
    let sillageConfigForm = null
    const sillageConfigListeners = new Set()
    function normalizeSillageConfig(value) {
      const source = value && ['auto', 'dsh', 'hindsight', 'none'].includes(value.memorySource) ? value.memorySource : 'auto'
      return {
        memorySource: source,
        hindsightGraph: !(value && value.hindsightGraph === false),
        hindsightPanelId: value && typeof value.hindsightPanelId === 'string' && value.hindsightPanelId ? value.hindsightPanelId : GRAPH_PANEL_ID,
      }
    }
    function applySillageConfig(value) {
      const next = normalizeSillageConfig(value)
      if (next.memorySource === sillageConfig.memorySource && next.hindsightGraph === sillageConfig.hindsightGraph && next.hindsightPanelId === sillageConfig.hindsightPanelId) return
      sillageConfig = next
      for (const listener of Array.from(sillageConfigListeners)) listener()
    }
    function useSillageConfig() {
      const [value, setValue] = useState(sillageConfig)
      useEffect(() => {
        const sync = () => setValue(sillageConfig)
        sillageConfigListeners.add(sync)
        sync()
        return () => { sillageConfigListeners.delete(sync) }
      }, [])
      return value
    }
    function SillageSettingsSection() {
      const config = useSillageConfig()
      const [saving, setSaving] = useState('')
      const [error, setError] = useState('')
      const setField = async (field, value) => {
        if (!sillageConfigForm) { setError(tr('Le service de réglages DSH n’est pas disponible.')); return }
        setSaving(field); setError('')
        try { const ok = await sillageConfigForm.set(field, value); if (!ok) setError(tr('Valeur refusée par DSH.')) }
        catch (e) { setError(String((e && e.message) || e).slice(0, 200)) }
        finally { setSaving('') }
      }
      const field = (label, control, hint) => h('label', { className: 'ltd-setting' },
        h('span', { className: 'ltd-setting-label' }, tr(label)), control,
        hint ? h('span', { className: 'ltd-setting-hint' }, tr(hint)) : null)
      return h('section', { className: 'ltd-settings', 'aria-label': 'Sillage' },
        h('h2', { className: 'ltd-settings-title' }, 'Sillage'),
        h('p', { className: 'ltd-settings-desc' }, tr('Toile de recherche et mémoire du tour. Choisissez la source de mémoire affichée dans le cerveau.')),
        field('Source mémoire',
          h('select', { className: 'ltd-setting-select', value: config.memorySource, disabled: saving === 'memorySource', onChange: (event) => setField('memorySource', event.target.value) },
            h('option', { value: 'auto' }, tr('Automatique — mémoire DSH + Hindsight si présent')),
            h('option', { value: 'dsh' }, tr('Mémoire injectée par DSH seulement')),
            h('option', { value: 'hindsight' }, tr('Hindsight — graphe et outils')),
            h('option', { value: 'none' }, tr('Aucune mémoire'))),
          'Par défaut, le plugin lit la mémoire injectée dans le tour. Hindsight est entièrement optionnel.'),
        (config.memorySource === 'auto' || config.memorySource === 'hindsight')
          ? field('Graphe Hindsight',
            h('input', { type: 'checkbox', checked: config.hindsightGraph !== false, disabled: saving === 'hindsightGraph', onChange: (event) => setField('hindsightGraph', event.target.checked) }),
            'Afficher le graphe Hindsight et « Ouvrir le graphe » quand le mode le permet.')
          : null,
        error ? h('p', { className: 'ltd-settings-error', role: 'alert' }, error) : null)
    }
    const uiLanguageListeners = new Set()
    function subscribeUiLanguage(listener) {
      uiLanguageListeners.add(listener)
      return () => { uiLanguageListeners.delete(listener) }
    }
    function publishUiLanguage(value) {
      const next = value === 'en' ? 'en' : 'fr'
      if (next === uiLanguage) return
      uiLanguage = next
      for (const listener of Array.from(uiLanguageListeners)) listener(next)
    }
    const UI_EN = {
      'Copier': 'Copy',
      'Copié': 'Copied',
      'Code': 'Code',
      'Retour à la ligne': 'Wrap',
      'Ne plus retourner à la ligne': 'Unwrap',
      'Notes': 'Notes',
      'Trajectoire de l’agent': 'Agent trajectory',
      'Demande': 'Prompt',
      'Mémoire': 'Memory',
      'Souvenir': 'Memory',
      'souvenir injecté': 'injected memory',
      'Réflexion': 'Reasoning',
      'Réponse': 'Response',
      'Question': 'Question',
      'Modèle': 'Model',
      'Terminé': 'Done',
      'En cours': 'Running',
      'Échec': 'Failed',
      '✓ Terminé': '✓ Done',
      '✗ Échec': '✗ Failed',
      'En attente de ta réponse': 'Waiting for your answer',
      'En attente de la réponse…': 'Waiting for the response…',
      'Réponse en cours…': 'Responding…',
      'Réflexion en cours…': 'Reasoning…',
      'Appel d’outil en cours…': 'Running tool…',
      'Un outil a échoué.': 'A tool failed.',
      'Étape interrompue.': 'Step interrupted.',
      'Texte complet': 'Full text',
      'Contenu non pris en charge': 'Unsupported content',
      'Chargement de l’image…': 'Loading image…',
      'Image indisponible': 'Image unavailable',
      'Erreur : ': 'Error: ',
      'Aucune étape en échec.': 'No failed steps.',
      'Toutes les étapes terminées sont masquées.': 'Completed steps are hidden.',
      'Aucune étape à afficher.': 'No steps to display.',
      'Choix multiples': 'Multiple choice',
      'Choix unique': 'Single choice',
      'Réponse libre': 'Free-form answer',
      'Réponse à sélectionner dans l’interface de question DSH.': 'Answer in the DSH question interface.',
      'Aller à la première étape en échec': 'Jump to the first failed step',
      'Aller à la dernière étape': 'Jump to the last step',
      'Étape précédente': 'Previous step',
      'Étape suivante': 'Next step',
      'Afficher toutes les étapes': 'Show all steps',
      'Afficher uniquement les étapes en échec': 'Show failed steps only',
      'Masquer les étapes terminées': 'Hide completed steps',
      'Affichage compact': 'Compact view',
      'Afficher les étapes en colonne': 'Stack steps vertically',
      'Afficher dans le dock': 'Show in dock',
      'Afficher dans le chat': 'Show in chat',
      'Arrêter le suivi et afficher toutes les étapes': 'Stop following and show all steps',
      'Revenir au direct': 'Back to live',
      'Arrêter de suivre': 'Stop following',
      'Arrêter le rejeu': 'Stop replay',
      'Rejouer le tour': 'Replay turn',
      'Vitesse du rejeu': 'Replay speed',
      'Réduire la hauteur': 'Reduce height',
      'Augmenter la hauteur': 'Increase height',
      'Replier le panneau': 'Collapse panel',
      'Déplier le panneau': 'Expand panel',
      'Déplier la trajectoire': 'Expand trajectory',
      ' · Tout voir': ' · View all',
      'en attente du modèle': 'waiting for the model',
      'échecs seulement': 'failed only',
      'terminées masquées': 'completed hidden',
      'libre': 'free scroll',
      'rejeu': 'replay',
      'question': 'question',
      'en cours': 'running',
      'terminé': 'done',
      'échec': 'failed',
      'message utilisateur': 'user message',
      'souvenirs injectés': 'injected memories',
      'raisonnement': 'reasoning',
      'réflexion en cours': 'reasoning',
      'réflexion': 'reasoning',
      'contenu': 'content',
      'texte complet': 'full text',
      'Sélectionner': 'Select',
      'Français / English': 'Français / English',
      'Français': 'French',
      'Passer en anglais': 'Switch to English',
      'Passer en français': 'Switch to French',
      'Traduire': 'Translate',
      'Traduction…': 'Translating…',
      'Voir l’original': 'View original',
      'Voir la traduction': 'View translation',
      'Réessayer': 'Retry',
      'Traduction impossible': 'Translation failed',
      'En parallèle': 'Parallel',
      'Tâches en arrière-plan': 'Background jobs',
      'Affiche du texte': 'Prints text',
      'Arrête une tâche': 'Stops a job',
      'Attend': 'Waits',
      'Attend la page': 'Waits for the page',
      'Attend une tâche': 'Waits for a job',
      'Change de branche': 'Switches branch',
      'Cherche dans les fichiers': 'Searches files',
      'Cherche en mémoire': 'Searches memories',
      'Cherche sur le web': 'Searches the web',
      'Clique dans la page': 'Clicks on the page',
      'Construit le projet': 'Builds the project',
      'Consulte la chronologie': 'Reads timeline',
      'Consulte la documentation': 'Reads documentation',
      'Crée un commit': 'Creates a commit',
      'Délègue': 'Delegates',
      'Démarre le projet': 'Starts the project',
      'Désactive': 'Disables',
      'Exécute un outil': 'Runs a tool',
      'Exécute un script': 'Runs a script',
      'Exécute un script Node': 'Runs a Node script',
      'Exécute un script Python': 'Runs a Python script',
      'Exécute un script Shell': 'Runs a shell script',
      'Exécute une commande': 'Runs a command',
      'Fusionne des branches': 'Merges branches',
      'Gère': 'Manages',
      'Gère la chronologie': 'Manages the timeline',
      'Gère les dépendances': 'Manages dependencies',
      'Gère une pull request': 'Handles a pull request',
      'Gère une tâche en arrière-plan': 'Manages a background job',
      "Inspecte l'état Git": 'Checks Git status',
      'Inspecte les fichiers': 'Inspects files',
      'Installe': 'Installs',
      'Retire': 'Removes',
      'Se place dans un dossier': 'Changes directory',
      'Installe les dépendances': 'Installs dependencies',
      'Interroge un service web': 'Queries a web service',
      'Interroge une base SQLite': 'Queries a SQLite database',
      'Interroge une base de données': 'Queries a database',
      'Lance les tests': 'Runs tests',
      'Lance une tâche en arrière-plan': 'Starts a background job',
      'Liste les plugins': 'Lists plugins',
      'Lit': 'Reads',
      'Lit l’entrée standard': 'Reads standard input',
      'Mesure la taille de fichiers': 'Measures file sizes',
      'Met à jour': 'Updates',
      'Met à jour les tâches': 'Updates tasks',
      'Modifie': 'Edits',
      'Modifie des fichiers': 'Modifies files',
      'Observe la page': 'Inspects the page',
      'Ouvre une page': 'Opens a page',
      'Planifie une tâche': 'Schedules a job',
      'Pousse la branche': 'Pushes the branch',
      'Prend une capture': 'Takes a screenshot',
      'Prépare les fichiers': 'Stages files',
      'Présente': 'Presents',
      'Remplit un champ': 'Fills a field',
      "Suit l'exécution CI": 'Watches the CI run',
      'Synchronise le dépôt': 'Synchronizes the repository',
      'Utilise': 'Uses',
      'Utilise Git': 'Uses Git',
      'Utilise GitHub CLI': 'Uses GitHub CLI',
      'Utilise le navigateur': 'Uses the browser',
      'Vérifie la syntaxe': 'Checks syntax',
      'Vérifie l’état de la PR': 'Checks PR status',
      'Active': 'Enables',
      'Commande': 'Command',
      'Modification de fichiers': 'File edit',
      'Lecture de fichiers': 'File read',
      'Recherche web': 'Web search',
      'Plugin': 'Plugin',
      'Connecteur MCP': 'MCP connector',
      'Agent': 'Agent',
      'Tâche en arrière-plan': 'Background job',
      'Chronologie': 'Timeline',
      'Tâches': 'Tasks',
      'Documentation': 'Documentation',
      'Navigateur': 'Browser',
      'Livrable': 'Deliverable',
      'Outil': 'Tool',
      'Tâche': 'Task',
      'Service web': 'Web service',
      'Autre': 'Other',
    }
    function tr(value) {
      if (uiLanguage !== 'en' || typeof value !== 'string') return value
      if (Object.prototype.hasOwnProperty.call(UI_EN, value)) return UI_EN[value]
      if (value.indexOf(' · ') >= 0) return value.split(' · ').map((part) => tr(part)).join(' · ')
      let match
      if ((match = value.match(/^Étape (\d+)\/(\d+)$/))) return 'Step ' + match[1] + '/' + match[2]
      if ((match = value.match(/^Étape (\d+) · (.+)$/))) return 'Step ' + match[1] + ' · ' + tr(match[2])
      if ((match = value.match(/^Étape (\d+)$/))) return 'Step ' + match[1]
      if ((match = value.match(/^tour (\d+)$/))) return 'turn ' + match[1]
      if ((match = value.match(/^rejeu (\d+)\/(\d+)$/))) return 'replay ' + match[1] + '/' + match[2]
      if ((match = value.match(/^(\d+) étapes?$/))) return match[1] + ' step' + (match[1] === '1' ? '' : 's')
      if ((match = value.match(/^… (\d+) étapes? avant$/))) return '… ' + match[1] + ' step' + (match[1] === '1' ? '' : 's') + ' before'
      if ((match = value.match(/^Afficher les (\d+) étapes? précédentes$/))) return 'Show previous ' + match[1] + ' step' + (match[1] === '1' ? '' : 's')
      if ((match = value.match(/^(\d+)\/(\d+) outils OK$/))) return match[1] + '/' + match[2] + ' tools OK'
      if ((match = value.match(/^(\d+) en cours$/))) return match[1] + ' running'
      if ((match = value.match(/^(\d+) échecs?$/))) return match[1] + ' failed'
      if ((match = value.match(/^(\d+) souvenirs? injectés?$/))) return match[1] + ' injected memor' + (match[1] === '1' ? 'y' : 'ies')
      if ((match = value.match(/^En parallèle · (\d+)$/))) return 'Parallel · ' + match[1]
      if ((match = value.match(/^\+(\d+) outils$/))) return '+' + match[1] + ' tools'
      if ((match = value.match(/^(\d+) car\.$/))) return match[1] + ' chars'
      if ((match = value.match(/^(\d+) fichiers$/))) return match[1] + ' files'
      if ((match = value.match(/^Erreur : ([\s\S]*)$/))) return 'Error: ' + match[1]
      return value
    }
    function localizeNode(node, context) {
      if (uiLanguage !== 'en') return node
      const ctx = context || { skip: false, inInput: false }
      if (typeof node === 'string') return ctx.skip ? node : tr(node)
      if (Array.isArray(node)) {
        let changed = false
        const next = node.map((child) => {
          const localized = localizeNode(child, ctx)
          if (localized !== child) changed = true
          return localized
        })
        return changed ? next : node
      }
      if (!node || typeof node !== 'object') return node
      const props = node.props || {}
      const className = typeof props.className === 'string' ? props.className : ''
      const nextCtx = { skip: ctx.skip, inInput: ctx.inInput }
      if (className) {
        if (/(?:^|\s)ltd-input(?:\s|$)/.test(className)) nextCtx.inInput = true
        if (/(?:^|\s)ltd-text(?:\s|$)/.test(className) && nextCtx.inInput) nextCtx.skip = true
        if (/(?:^|\s)(?:ltd-memory-block|ltd-reflection-text|ltd-reasoning-full|ltd-answer-fallback|ltd-answer-other|ltd-question-header|ltd-question-text|ltd-question-option-label|ltd-question-option-desc|ltd-tool-subject|ltd-plugin-badge|ltd-tool-ico|ltd-hover-verb|ltd-hover-tech|ltd-error-detail)(?:\s|$)/.test(className)) nextCtx.skip = true
      }
      let changed = false
      const nextProps = {}
      for (const key in props) {
        if (key === 'children') continue
        let value = props[key]
        if (!nextCtx.skip && (key === 'title' || key === 'aria-label') && typeof value === 'string') {
          const localized = tr(value)
          if (localized !== value) changed = true
          value = localized
        }
        nextProps[key] = value
      }
      if (props.children !== undefined) {
        const localizedChildren = localizeNode(props.children, nextCtx)
        if (localizedChildren !== props.children) changed = true
        nextProps.children = localizedChildren
      }
      if (!changed) return node
      return cloneElement(node, nextProps)
    }
    function markdownLabels() {
      return {
        code: {
          copyLabel: tr('Copier'),
          copiedLabel: tr('Copié'),
          toolbarLabels: {
            codeLabel: tr('Code'),
            wrapLabel: tr('Retour à la ligne'),
            unwrapLabel: tr('Ne plus retourner à la ligne'),
          },
        },
        footnotes: tr('Notes'),
      }
    }

    const CSS = `
.ltd-constellation-node-pulse{transform-box:fill-box;transform-origin:center;animation:ltd-node-pulse 3.2s ease-in-out infinite}
@keyframes ltd-node-pulse{0%,100%{transform:scale(.82);opacity:.2}50%{transform:scale(1.35);opacity:.55}}

.ltd-zoom-content{display:flex;flex-direction:column;align-items:stretch;gap:0;margin-top:6px;animation:ltd-zoom-in .2s ease both}
.ltd-zoom-content .ltd-node,
.ltd-zoom-content .ltd-reflection-card,
.ltd-zoom-content .ltd-reflection-wide{width:auto;max-width:100%}
.ltd-zoom-content .ltd-tools{width:auto;margin:4px 0 0 22px}
.ltd-zoom-content .ltd-vlink{margin-left:18px}
@keyframes ltd-zoom-in{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:none}}
.ltd-zoom-anchor{position:fixed;z-index:10020;transform:translate(-50%,-50%);}
.ltd-zoom-pop{width:min(450px,calc(100vw - 24px));max-height:min(520px,74vh);overflow:auto;box-sizing:border-box;padding:10px;border:.5px solid color-mix(in srgb,#22d3ee 35%,var(--dsw-alias-border-l2));border-radius:12px;background:var(--dsw-alias-bg-layer-1,#14171d);box-shadow:0 14px 44px rgba(0,0,0,.5),0 0 26px color-mix(in srgb,#22d3ee 18%,transparent);animation:ltd-zoom-pop-in .18s cubic-bezier(.2,.8,.2,1) both;pointer-events:auto}
.ltd-zoom-pop .ltd-zoom-content{margin-top:0;animation:none}
.ltd-zoom-pop{color:#eef3fb;background:#121a27;--dsw-alias-bg-base:#0b1017;--dsw-alias-bg-layer-1:#141b27;--dsw-alias-bg-layer-2:#101622;--dsw-alias-bg-layer-3:#0e1521;--dsw-alias-border-l2:#263245;--dsw-alias-border-l3:#2b394d;--dsw-alias-label-primary:#eef3fb;--dsw-alias-label-secondary:#cbd5e1;--dsw-alias-label-tertiary:#9aa9bf;--dsw-alias-state-business-primary:#38bdf8;--dsw-alias-state-success-primary:#34d399;--dsw-alias-state-error-primary:#fb7185}
@keyframes ltd-zoom-pop-in{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:scale(1)}}
.ltd-step.is-hovered .ltd-card{outline:1px solid color-mix(in srgb,#22d3ee 40%,transparent);outline-offset:0;box-shadow:0 0 12px color-mix(in srgb,#22d3ee 12%,transparent)}
.ltd-step.is-selected .ltd-card{outline:1.5px solid color-mix(in srgb,#22d3ee 55%,transparent);outline-offset:0;box-shadow:0 0 16px color-mix(in srgb,#22d3ee 20%,transparent)}
.ltd-souvenir-tag{display:inline-block;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 5px;border-radius:999px;border:.5px solid color-mix(in srgb,#22d3ee 26%,var(--dsw-alias-border-l2));background:color-mix(in srgb,#22d3ee 7%,transparent);font-size:8.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}

.ltd-dock{position:relative;width:100%;max-width:var(--dsh-composer-card-max-width,820px);box-sizing:border-box;margin:0 auto 6px;padding:7px 10px;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-primary);font-size:11.5px}
.ltd-head{display:flex;align-items:center;gap:4px;min-height:20px}
.ltd-title{flex:none;font-size:9.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.ltd-meta{flex:1 1 80px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.ltd-state{margin-left:auto;padding:1px 6px;border:.5px solid var(--dsw-alias-border-l3);border-radius:999px;font-size:10px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.ltd-state.is-run{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}
.ltd-toggle{flex:none;width:20px;height:20px;padding:0;border:.5px solid var(--dsw-alias-border-l3);border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:1;font-size:11px}
.ltd-card{box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:11px;background:var(--dsw-alias-bg-layer-1,transparent);padding:5px 7px}
.ltd-kicker{font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.ltd-text{margin-top:2px;font-size:11.5px;line-height:15.5px;overflow-wrap:anywhere}
.ltd-response-summary{margin-top:2px;font-size:10.5px;line-height:1.3;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.ltd-answer-image-block{display:flex;flex-direction:column;gap:4px}
.ltd-answer-image{display:inline-flex;max-width:100%;overflow:hidden;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2,transparent);text-decoration:none;color:var(--dsw-alias-label-tertiary)}
.ltd-answer-image img{display:block;max-width:100%;max-height:360px;width:auto;height:auto;object-fit:contain}
.ltd-answer-image.is-pending{padding:10px 12px;font-size:10px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}
.ltd-question-body{display:flex;flex-direction:column;gap:8px}
.ltd-question-item{display:flex;flex-direction:column;gap:4px}
.ltd-question-header{font-size:9px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.ltd-question-text{font-size:12px;line-height:1.45;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.ltd-question-options{display:flex;flex-direction:column;gap:3px}
.ltd-question-option{display:flex;align-items:flex-start;gap:6px;padding:4px 6px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2,transparent) 55%,transparent)}
.ltd-question-mark{flex:none;width:11px;height:11px;margin-top:2px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l3,var(--dsw-alias-border-l2));border-radius:50%}
.ltd-question-mark.is-multi{border-radius:3px}
.ltd-question-option-main{display:flex;flex-direction:column;gap:1px;min-width:0}
.ltd-question-option-label{font-size:11px;line-height:1.35;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.ltd-question-option-desc{font-size:10px;line-height:1.35;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.ltd-question-meta{font-size:9px;color:var(--dsw-alias-label-tertiary)}
.ltd-question-note{font-size:10px;line-height:1.35;color:var(--dsw-alias-label-tertiary);padding-top:4px;border-top:.5px dashed var(--dsw-alias-border-l2)}
.ltd-hover-verb{flex:none;font-weight:600;color:var(--dsw-alias-label-secondary);white-space:normal;overflow-wrap:anywhere}
.ltd-hover-tech{flex:none;width:100%;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:9px}
.ltd-gap{flex:none;width:22px;height:1px}
.ltd-vlink{position:relative;flex:none;width:14px;height:18px;margin:0 0 0 18px;opacity:.85}
.ltd-vlink:before{content:"";position:absolute;left:50%;top:0;bottom:5px;width:1px;background:var(--dsw-alias-border-l3);transform-origin:center top;transform:translateX(-50%) scaleY(1);animation:ltd-vlink-line .26s cubic-bezier(.2,.8,.2,1) both}
.ltd-vlink:after{content:"";position:absolute;left:50%;bottom:2px;width:5px;height:5px;border-right:1px solid var(--dsw-alias-label-tertiary);border-bottom:1px solid var(--dsw-alias-label-tertiary);opacity:1;transform:translateX(-50%) rotate(45deg) scale(1);animation:ltd-vlink-head .16s ease-out .20s both}
.ltd-vlink-flow{position:absolute;left:50%;top:0;bottom:5px;width:1px;transform:translateX(-50%);background:repeating-linear-gradient(to bottom,var(--dsw-alias-state-business-primary) 0 2px,transparent 2px 8px);background-size:1px 8px;opacity:.65;animation:ltd-vlink-flow-in .2s ease-out .26s both,ltd-flow-y 1.6s linear .26s infinite}
.ltd-card{transition:border-color .15s,box-shadow .15s,transform .15s}
.ltd-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 40%,var(--dsw-alias-border-l2));box-shadow:0 2px 10px rgba(0,0,0,.18);transform:translateY(-1px)}
.ltd-node{position:relative;width:210px;overflow:hidden}
.ltd-node-response{width:270px}
.ltd-step-last .ltd-node{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,var(--dsw-alias-border-l2));background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 5%,var(--dsw-alias-bg-layer-1,transparent)),var(--dsw-alias-bg-layer-1,transparent));box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 24%,transparent),0 6px 18px rgba(0,0,0,.22)}
.ltd-step-last .ltd-text{font-size:12.5px;line-height:16.5px}
.ltd-node-run{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 50%,transparent);animation:ltd-glow 2.2s ease-in-out infinite}
.ltd-node-failed{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,var(--dsw-alias-border-l2));animation:ltd-fail-flash .85s ease-out 1}
.ltd-node-complete{animation:ltd-complete-glow 1s ease-out 1}
.ltd-node-complete:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,transparent 25%,color-mix(in srgb,var(--dsw-alias-state-success-primary) 24%,transparent) 50%,transparent 75%);transform:translateX(-110%);animation:ltd-sheen .9s ease-out 1}
.ltd-node-complete .ltd-status-badge.done{animation:ltd-done-ring .7s ease-out 1}
.ltd-stephead{display:flex;align-items:flex-start;gap:6px;flex-wrap:nowrap;row-gap:0}
.ltd-stephead-main{display:flex;align-items:center;gap:4px;flex-wrap:wrap;row-gap:2px;min-width:0;flex:1 1 auto}
.ltd-task-icon{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;width:48px;height:48px;box-sizing:border-box;border:.5px solid color-mix(in srgb,var(--ltd-kind,var(--dsw-alias-border-l3)) 42%,var(--dsw-alias-border-l2));border-radius:14px;background:linear-gradient(135deg,color-mix(in srgb,var(--ltd-kind,#a78bfa) 16%,transparent),transparent 70%),var(--dsw-alias-bg-layer-1,transparent);color:var(--ltd-kind,#c4b5fd);box-shadow:inset 0 0 12px color-mix(in srgb,var(--ltd-kind,#a78bfa) 10%,transparent),0 2px 10px rgba(0,0,0,.12);overflow:hidden}
.ltd-task-icon .ltd-task-svg{width:34px;height:34px;color:currentColor;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--ltd-kind,#a78bfa) 55%,transparent))}
.ltd-icon-part{transform-box:fill-box;transform-origin:center}
.ltd-thinking-dots{transform-box:view-box;transform-origin:12px 10.5px;animation:ltd-thinking-spin 2.4s linear infinite}
.ltd-thinking-head{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ltd-thinking-dot{fill:#facc15;stroke:none;filter:drop-shadow(0 0 1.5px rgba(250,204,21,.55))}
.ltd-task-icon.is-live{animation:ltd-icon-halo 1.8s ease-in-out infinite}
.ltd-task-icon.is-live .ltd-thinking-dots{animation-duration:1.1s}
.ltd-part-brain-4{animation-delay:.18s}
.ltd-part-brain-5{animation-delay:.36s}
.ltd-part-brain-6{animation-delay:.54s}
.ltd-part-cmd-1{animation:ltd-prompt-pulse 1.8s ease-in-out infinite}
.ltd-part-cmd-2{animation:ltd-cursor-blink 1s steps(2,end) infinite}
.ltd-part-edit-0,.ltd-part-edit-1{transform-box:view-box;transform-origin:5px 19px;animation:ltd-pencil-wiggle 1.8s ease-in-out infinite}
.ltd-part-read-0,.ltd-part-read-1{animation:ltd-read-scan 2.2s ease-in-out infinite}
.ltd-part-web-1{transform-box:view-box;transform-origin:12px 12px;animation:ltd-globe-spin 5s linear infinite}
.ltd-part-plugin-0,.ltd-part-plugin-1,.ltd-part-plugin-2,.ltd-part-plugin-3{animation:ltd-plug-in 2.4s ease-in-out infinite}
.ltd-part-mcp-0,.ltd-part-mcp-1{animation:ltd-node-pulse 1.8s ease-in-out infinite}
.ltd-part-agent-0{animation:ltd-agent-spin 3.6s ease-in-out infinite}
.ltd-part-job-1{transform-box:view-box;transform-origin:12px 12px;animation:ltd-clock-spin 6s linear infinite}
.ltd-part-timeline-3{animation:ltd-timeline-dot 2.2s ease-in-out infinite}
.ltd-part-todo-1{stroke-dasharray:1;stroke-dashoffset:1;animation:ltd-check-draw 2.4s ease-in-out infinite}
.ltd-part-docs-2,.ltd-part-docs-3{animation:ltd-doc-line 2.4s ease-in-out infinite}
.ltd-part-docs-3{animation-delay:.18s}
.ltd-part-browser-3,.ltd-part-browser-4{animation:ltd-browser-eye 4s ease-in-out infinite}
.ltd-part-browser-4{animation:ltd-read-scan 2.2s ease-in-out infinite,ltd-browser-eye 4s ease-in-out infinite}
.ltd-part-browser-5,.ltd-part-browser-6{opacity:0;animation:ltd-browser-mouse 4s ease-in-out infinite}
.ltd-part-present-2{animation:ltd-bow-pulse 2s ease-in-out infinite}
.ltd-part-question-1,.ltd-part-question-2{animation:ltd-question-bob 1.8s ease-in-out infinite}
.ltd-part-response-1{stroke-dasharray:1;stroke-dashoffset:1;animation:ltd-check-draw 2.4s ease-in-out infinite}
.ltd-task-icon .ltd-icon-part,.ltd-task-icon .ltd-thinking-dots{animation-play-state:paused}
.ltd-task-icon.is-live .ltd-icon-part,.ltd-task-icon.is-live .ltd-thinking-dots{animation-play-state:running}
.ltd-tool .ltd-icon-part,.ltd-tool .ltd-brain{animation-play-state:paused}
.ltd-tool.ltd-tool-active .ltd-icon-part,.ltd-tool.ltd-tool-active .ltd-brain{animation-play-state:running}
.ltd-status-badge{display:inline-flex;align-items:center;padding:1px 6px;border:.5px solid transparent;border-radius:999px;font-size:9.5px;font-weight:600;line-height:1.5;white-space:nowrap}
.ltd-status-badge.done{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.ltd-status-badge.active{color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 35%,transparent)}
.ltd-status-badge.failed{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,transparent)}
.ltd-status-badge.active:before{content:"";width:4px;height:4px;margin-right:4px;border-radius:50%;background:currentColor;animation:ltd-pulse 1.4s ease-in-out infinite}
.ltd-plugin-badge{position:relative;display:inline-block;flex:0 1 auto;min-width:0;max-width:130px;box-sizing:border-box;padding:1px 7px 1px 15px;border:1px solid transparent;border-radius:999px;vertical-align:middle;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;font-weight:600;line-height:1.5;letter-spacing:.01em;color:var(--dsw-alias-label-primary);background:linear-gradient(135deg,color-mix(in srgb,#8b5cf6 16%,transparent),color-mix(in srgb,#06b6d4 16%,transparent)) padding-box,linear-gradient(90deg,#a78bfa,#22d3ee,#f472b6,#a78bfa,#a78bfa) border-box;background-origin:padding-box,border-box;background-size:100% 100%,300% 100%;box-shadow:0 0 12px color-mix(in srgb,#a78bfa 22%,transparent)}
.ltd-mcp-badge{max-width:175px}
.ltd-plugin-badge.is-live{animation:ltd-badge-border 3s linear infinite,ltd-badge-in .35s ease-out both}
.ltd-plugin-badge:before{content:"";position:absolute;left:6px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:linear-gradient(135deg,#a78bfa,#22d3ee);box-shadow:0 0 5px #22d3ee}
.ltd-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-tertiary)}
.ltd-dot.done{background:var(--dsw-alias-state-success-primary)}
.ltd-dot.failed{background:var(--dsw-alias-state-error-primary)}
.ltd-dot.active{background:var(--dsw-alias-state-business-primary);animation:ltd-pulse 1.4s ease-in-out infinite}
.ltd-tools{position:relative;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;width:198px;margin:3px 0 0 12px;padding-left:10px}
.ltd-tools:before{content:"";position:absolute;left:0;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l3);transform-origin:top;transition:background-color .15s;animation:ltd-line-y .28s cubic-bezier(.2,.8,.2,1) .26s both}
.ltd-step:hover .ltd-tools:before{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,var(--dsw-alias-border-l3))}
.ltd-tools.is-live:before{background:repeating-linear-gradient(to bottom,var(--dsw-alias-state-business-primary) 0 4px,transparent 4px 8px);background-size:1px 8px;animation:ltd-line-y .28s cubic-bezier(.2,.8,.2,1) .26s both,ltd-flow-y .8s linear .55s infinite}
.ltd-tool{position:relative;box-sizing:border-box;display:flex;align-items:center;gap:4px;width:100%;min-width:0;margin-left:-3px;padding:1px 2px 1px calc(2px + var(--ltd-depth,0) * 10px);border-radius:4px;font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;transition:background-color .15s}
.ltd-step-last .ltd-tool{animation:ltd-tool-in .22s ease-out both;animation-delay:calc(.34s + var(--ltd-i,0) * 45ms)}
.ltd-tool:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent)}
.ltd-tool.ltd-tool-active{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 35%,transparent)}
.ltd-tool.ltd-tool-failed{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent)}
.ltd-tool:before{content:"";position:absolute;left:-10px;top:50%;width:8px;height:1px;background:var(--dsw-alias-border-l3);transform-origin:left;animation:ltd-line-x .25s cubic-bezier(.22,1,.36,1) both}
.ltd-kind-cmd{--ltd-kind:#e09045}
.ltd-kind-web{--ltd-kind:#3aa6a6}
.ltd-kind-edit{--ltd-kind:#4cae78}
.ltd-kind-read{--ltd-kind:#6b8de3}
.ltd-kind-agent{--ltd-kind:#a07ae0}
.ltd-kind-job{--ltd-kind:#c79a45}
.ltd-kind-memory{--ltd-kind:#c77dff}
.ltd-kind-plugin{--ltd-kind:#d9a441}
.ltd-kind-browser{--ltd-kind:#4fb3d9}
.ltd-kind-docs{--ltd-kind:#8bb174}
.ltd-kind-timeline{--ltd-kind:#5aa9e6}
.ltd-kind-todo{--ltd-kind:#7fb069}
.ltd-kind-present{--ltd-kind:#58b7a5}
.ltd-kind-question{--ltd-kind:#d9a441}
.ltd-kind-other{--ltd-kind:var(--dsw-alias-label-tertiary)}
.ltd-kind-reflection{--ltd-kind:#e2e8f0}
.ltd-kind-response{--ltd-kind:var(--dsw-alias-state-success-primary)}
.ltd-kind-mcp{--ltd-kind:#7dd3fc}
.ltd-tool-name{flex:0 1 auto;max-width:86px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:5px;font-weight:600;color:var(--dsw-alias-label-primary);box-shadow:inset 2px 0 0 var(--ltd-kind,var(--dsw-alias-label-tertiary))}
.ltd-tool-state{flex:none;width:9px;text-align:center;font-size:10px;line-height:1;font-weight:600}
.ltd-tool-state.done{color:var(--dsw-alias-state-success-primary)}
.ltd-tool-state.failed{color:var(--dsw-alias-state-error-primary)}
.ltd-tool-state.active{color:var(--dsw-alias-state-business-primary);animation:ltd-pulse 1.4s ease-in-out infinite}
.ltd-tool-dur{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.ltd-toolstat{padding:1px 5px;border:.5px solid var(--dsw-alias-border-l3);border-radius:999px;font-size:10px;white-space:nowrap;color:var(--dsw-alias-label-tertiary)}
.ltd-toolstat.is-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.ltd-toolstat.is-run{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 40%,transparent)}
.ltd-toolstat.is-bad{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent)}
.ltd-more{font-size:10px;color:var(--dsw-alias-label-tertiary)}
.ltd-parallel{padding:1px 0 1px 2px;font-size:9.5px;font-weight:600;color:var(--dsw-alias-label-tertiary);letter-spacing:.02em}
.ltd-head{flex-wrap:nowrap;row-gap:0;gap:4px}
.ltd-head>.ltd-toolstat,.ltd-head>.ltd-state,.ltd-head>.ltd-toggle{flex:none}
.ltd-toggle.is-on{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}
.ltd-toggle.ltd-wide{width:auto;min-width:26px;padding:0 4px;font-size:9.5px}
.ltd-toggle.ltd-lang{width:auto;min-width:22px;padding:0 3px;font-size:9px}
.ltd-langswitch{display:inline-flex;align-items:center;gap:2px;flex:none}
.ltd-body{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .28s cubic-bezier(.22,1,.36,1),opacity .18s ease}
.ltd-body.is-open{grid-template-rows:1fr;opacity:1}
.ltd-body-inner{position:relative;min-height:0;overflow:hidden}
.ltd-body:not(.is-open)>.ltd-body-inner{visibility:hidden}
.ltd-minimal{display:flex;align-items:center;gap:3px;box-sizing:border-box;width:100%;max-width:100%;margin-top:5px;padding:4px 7px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,transparent) 70%,transparent);color:inherit;font:inherit;text-align:left;cursor:pointer;overflow-x:auto;scrollbar-width:none}
.ltd-minimal::-webkit-scrollbar{display:none}
.ltd-minimal:hover{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 35%,var(--dsw-alias-border-l2))}
.ltd-mini-step{width:30px;height:30px;border-radius:10px;flex:none;box-shadow:none;animation:none !important}
.ltd-mini-step .ltd-task-svg{width:20px;height:20px}
.ltd-mini-step .ltd-icon-part{animation:none !important}
.ltd-mini-link{position:relative;flex:none;width:14px;height:1px;background:var(--dsw-alias-border-l3)}
.ltd-mini-link:after{content:"";position:absolute;right:-1px;top:50%;width:4px;height:4px;border-top:1px solid var(--dsw-alias-label-tertiary);border-right:1px solid var(--dsw-alias-label-tertiary);transform:translateY(-50%) rotate(45deg)}
.ltd-tool-dur{display:none}
.ltd-tool-ico{flex:none;width:15px;text-align:center;font-size:12px;line-height:1;color:var(--ltd-kind,var(--dsw-alias-label-tertiary));font-family:var(--ds-font-family-code,ui-monospace,monospace)}
.ltd-tool-ico-brain{display:inline-flex;align-items:center;justify-content:center}
.ltd-tool-ico .ltd-brain{width:14px;height:14px}
.ltd-tool-ico-brain .ltd-brain{animation:ltd-brain-idle 2.8s ease-in-out infinite}
.ltd-tool.ltd-tool-active .ltd-tool-ico:not(.ltd-tool-ico-brain){animation:ltd-question-bob 1.8s ease-in-out infinite}
.ltd-task-icon:not(.is-live) .ltd-icon-part,.ltd-task-icon:not(.is-live) .ltd-thinking-dots,.ltd-memory-badge:not(.is-live) .ltd-icon-part,.ltd-memory-badge:not(.is-live) .ltd-brain,.ltd-tool:not(.ltd-tool-active) .ltd-icon-part,.ltd-tool:not(.ltd-tool-active) .ltd-brain{animation:none !important}
.ltd-dock.is-done .ltd-task-icon,.ltd-dock.is-done .ltd-task-icon .ltd-icon-part,.ltd-dock.is-done .ltd-task-icon .ltd-thinking-dots,.ltd-dock.is-done .ltd-memory-badge .ltd-brain,.ltd-dock.is-done .ltd-memory-badge .ltd-icon-part,.ltd-dock.is-done .ltd-plugin-badge{animation:none !important}
.ltd-step-done .ltd-task-icon,.ltd-step-done .ltd-task-icon .ltd-icon-part,.ltd-step-done .ltd-task-icon .ltd-thinking-dots,.ltd-step-done .ltd-tool .ltd-icon-part,.ltd-step-done .ltd-tool .ltd-brain,.ltd-step-done .ltd-plugin-badge,.ltd-step-done .ltd-memory-badge .ltd-brain,.ltd-step-done .ltd-memory-badge .ltd-icon-part,.ltd-node-complete .ltd-task-icon,.ltd-node-complete .ltd-task-icon .ltd-icon-part,.ltd-node-complete .ltd-task-icon .ltd-thinking-dots,.ltd-node-complete .ltd-tool .ltd-icon-part,.ltd-node-complete .ltd-tool .ltd-brain,.ltd-node-complete .ltd-plugin-badge,.ltd-node-complete .ltd-memory-badge .ltd-brain,.ltd-node-complete .ltd-memory-badge .ltd-icon-part,.ltd-node-failed .ltd-task-icon,.ltd-node-failed .ltd-task-icon .ltd-icon-part,.ltd-node-failed .ltd-task-icon .ltd-thinking-dots,.ltd-node-failed .ltd-tool .ltd-icon-part,.ltd-node-failed .ltd-tool .ltd-brain,.ltd-node-failed .ltd-plugin-badge,.ltd-node-failed .ltd-memory-badge .ltd-brain,.ltd-node-failed .ltd-memory-badge .ltd-icon-part{animation:none !important}
.ltd-task-icon:not(.is-live) .ltd-part-todo-1,.ltd-task-icon:not(.is-live) .ltd-part-response-1,.ltd-memory-badge:not(.is-live) .ltd-part-todo-1,.ltd-memory-badge:not(.is-live) .ltd-part-response-1,.ltd-tool:not(.ltd-tool-active) .ltd-part-todo-1,.ltd-tool:not(.ltd-tool-active) .ltd-part-response-1,.ltd-dock.is-done .ltd-part-todo-1,.ltd-dock.is-done .ltd-part-response-1{stroke-dashoffset:0}
.ltd-step-done .ltd-part-todo-1,.ltd-step-done .ltd-part-response-1,.ltd-node-complete .ltd-part-todo-1,.ltd-node-complete .ltd-part-response-1,.ltd-node-failed .ltd-part-todo-1,.ltd-node-failed .ltd-part-response-1{stroke-dashoffset:0 !important}
.ltd-tool-name{max-width:none;flex:none;padding-left:0;box-shadow:none}
.ltd-tool-subject{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:9.5px}
.ltd-tool.ltd-tool-failed .ltd-tool-name{color:var(--dsw-alias-state-error-primary)}
.ltd-branch-pulse{position:absolute;left:-3px;top:0;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-business-primary);box-shadow:0 0 7px var(--dsw-alias-state-business-primary);animation:ltd-travel-y 1.35s ease-in-out infinite}
.ltd-tool-state.done{animation:ltd-check-pop .45s cubic-bezier(.22,1,.36,1) both}
.ltd-dock.is-done .ltd-state{animation:ltd-done-pop .5s ease-out}
.ltd-dock.is-done .ltd-title:after{content:" ✦";display:inline-block;font-size:10px;animation:ltd-sparkle 1.15s ease-out both}
.ltd-dock.is-tall .ltd-card{padding:8px 10px;border-radius:12px}
.ltd-dock.is-tall .ltd-text{font-size:11.5px;line-height:15.5px}
.ltd-dock.is-tall .ltd-node{width:230px}
.ltd-dock.is-tall .ltd-node-response{width:290px}
.ltd-dock.is-tall .ltd-reflection-card{width:230px}
.ltd-dock.is-tall .ltd-reflection-wide{width:290px}
.ltd-dock.is-tall .ltd-tools{width:218px}
.ltd-dock.is-tall .ltd-tool{font-size:10.5px;padding:3px 4px 3px calc(4px + var(--ltd-depth,0) * 10px);flex-wrap:wrap;align-items:flex-start;row-gap:1px}
.ltd-dock.is-tall .ltd-tool-dur{display:inline}
.ltd-dock.is-tall .ltd-tool-name{white-space:normal;overflow:visible}
.ltd-dock.is-arcade .ltd-state.is-run{color:#4dd7ff;border-color:#4dd7ff}
.ltd-dock.is-arcade .ltd-tools.is-live:before{background:repeating-linear-gradient(to bottom,#ff4d9a 0 4px,transparent 4px 8px);background-size:1px 8px}
.ltd-dock.is-arcade .ltd-link-pulse,.ltd-dock.is-arcade .ltd-branch-pulse{background:#4dd7ff;box-shadow:0 0 9px #4dd7ff}
.ltd-dock.is-arcade .ltd-node-run{border-color:#ff4d9a;box-shadow:0 0 12px color-mix(in srgb,#ff4d9a 35%,transparent)}
.ltd-dock.is-arcade .ltd-tool.ltd-tool-active{background:color-mix(in srgb,#4dd7ff 15%,transparent);box-shadow:0 0 0 1px #4dd7ff}
.ltd-toolstat.ltd-failbtn{font:inherit;font-size:10.5px;cursor:pointer;background:transparent}
.ltd-toolstat.ltd-failbtn:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent)}
.ltd-question-badge{display:inline-flex;align-items:center;padding:1px 6px;border:.5px solid color-mix(in srgb,#d9a441 45%,transparent);border-radius:999px;font-size:9.5px;font-weight:600;color:#e5b45a;background:color-mix(in srgb,#d9a441 10%,transparent)}
.ltd-error-detail{margin-top:2px;padding:2px 5px;border-left:2px solid var(--dsw-alias-state-error-primary);border-radius:0 4px 4px 0;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);color:var(--dsw-alias-state-error-primary);font-size:9.5px;line-height:1.3;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ltd-reasoning-full{margin-top:3px;padding:4px 6px;border-left:1.5px solid color-mix(in srgb,#a78bfa 35%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,transparent) 70%,transparent);white-space:pre-wrap;line-height:1.4;font-size:9.5px;color:var(--dsw-alias-label-secondary);max-height:150px;overflow:auto}
.ltd-reflection-card{width:210px;flex:none;box-sizing:border-box}
.ltd-reflection-wide{width:270px}
.ltd-reflection-text{margin-top:2px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ltd-reflection-actions{display:flex;align-items:center;gap:6px;margin-top:3px}
.ltd-reflection-translate{padding:0;border:0;background:none;font:inherit;font-size:9.5px;color:var(--dsw-alias-state-business-primary);cursor:pointer}
.ltd-reflection-translate:hover{text-decoration:underline}
.ltd-reflection-translate:disabled{opacity:.55;cursor:default;text-decoration:none}
.ltd-reflection-status{font-size:9px;color:var(--dsw-alias-state-error-primary)}
.ltd-reflection-details{margin-top:3px;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.ltd-reflection-details summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:4px}
.ltd-reflection-details summary::-webkit-details-marker{display:none}
.ltd-reflection-details summary:after{content:"▸";margin-left:auto;font-size:9px;color:var(--dsw-alias-label-tertiary)}
.ltd-reflection-details[open] summary:after{content:"▾"}
.ltd-reflection-details .ltd-reasoning-full{margin-top:4px}
.ltd-answer-full{max-height:260px}
.ltd-dock.is-compact .ltd-card{padding:4px 6px}
.ltd-dock.is-compact .ltd-node{width:190px}
.ltd-dock.is-compact .ltd-node-response{width:240px}
.ltd-dock.is-compact .ltd-tools{width:178px}
.ltd-dock.is-compact .ltd-text{font-size:11px;line-height:15px}
.ltd-dock.is-compact .ltd-task-icon{width:36px;height:36px;border-radius:11px}
.ltd-dock.is-compact .ltd-task-icon .ltd-task-svg{width:25px;height:25px}
.ltd-dock.is-compact .ltd-reflection-card{width:190px}
.ltd-dock.is-compact .ltd-reflection-wide{width:240px}
.ltd-dock.is-vertical .ltd-node,.ltd-dock.is-vertical .ltd-node-response{width:auto}
.ltd-dock.is-vertical .ltd-reflection-card,.ltd-dock.is-vertical .ltd-reflection-wide{width:auto}
.ltd-dock.is-vertical .ltd-tools{width:auto;margin:3px 0 0 22px;padding-left:10px}
.ltd-input .ltd-text{white-space:pre-wrap}
.ltd-dock:not(.is-vertical) .ltd-input .ltd-text{max-height:180px;overflow-y:auto}
@keyframes ltd-pulse{0%,100%{opacity:.45;transform:scale(.9)}50%{opacity:1;transform:scale(1.2)}}
@keyframes ltd-tool-in{0%{opacity:0;transform:translateX(-4px)}100%{opacity:1;transform:none}}
@keyframes ltd-line-x{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}
@keyframes ltd-line-y{0%{transform:scaleY(0)}100%{transform:scaleY(1)}}
@keyframes ltd-arrow-in{0%{opacity:0;transform:translateY(-50%) rotate(45deg) scale(.5)}100%{opacity:1;transform:translateY(-50%) rotate(45deg) scale(1)}}
@keyframes ltd-arrow-in-y{0%{opacity:0;transform:translateX(-50%) rotate(135deg) scale(.5)}100%{opacity:1;transform:translateX(-50%) rotate(135deg) scale(1)}}
@keyframes ltd-vlink-line{from{transform:translateX(-50%) scaleY(0)}to{transform:translateX(-50%) scaleY(1)}}
@keyframes ltd-vlink-head{from{opacity:0;transform:translateX(-50%) rotate(45deg) scale(.5)}to{opacity:1;transform:translateX(-50%) rotate(45deg) scale(1)}}
@keyframes ltd-vlink-flow-in{from{opacity:0}to{opacity:.65}}
@keyframes ltd-glow{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--dsw-alias-state-business-primary) 0%,transparent)}50%{box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary) 28%,transparent)}}
@keyframes ltd-travel-x{0%{left:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{left:calc(100% - 6px);opacity:0}}
@keyframes ltd-travel-y{0%{top:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{top:calc(100% - 5px);opacity:0}}
@keyframes ltd-check-pop{0%{transform:scale(.5);text-shadow:0 0 0 transparent}50%{transform:scale(1.35);text-shadow:0 0 8px currentColor}100%{transform:scale(1);text-shadow:none}}
@keyframes ltd-done-pop{0%{transform:scale(.8);opacity:.4}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
@keyframes ltd-sparkle{0%{opacity:0;transform:scale(.3) rotate(-20deg)}35%{opacity:1;transform:scale(1.25) rotate(0)}100%{opacity:.35;transform:scale(.95)}}
@keyframes ltd-complete-glow{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--dsw-alias-state-success-primary) 0%,transparent)}35%{box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,transparent),0 0 18px color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,transparent)}100%{box-shadow:0 0 0 0 transparent}}
@keyframes ltd-sheen{0%{transform:translateX(-110%)}100%{transform:translateX(110%)}}
@keyframes ltd-fail-flash{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--dsw-alias-state-error-primary) 0%,transparent)}40%{box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,transparent),0 0 16px color-mix(in srgb,var(--dsw-alias-state-error-primary) 25%,transparent)}100%{box-shadow:0 0 0 0 transparent}}
@keyframes ltd-done-ring{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,transparent)}100%{box-shadow:0 0 0 6px transparent}}
@keyframes ltd-badge-border{from{background-position:0 0,0% 50%}to{background-position:0 0,300% 50%}}
@keyframes ltd-badge-in{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:none}}
@keyframes ltd-icon-halo{0%,100%{box-shadow:inset 0 0 12px color-mix(in srgb,var(--ltd-kind,#a78bfa) 10%,transparent),0 2px 10px rgba(0,0,0,.12)}50%{box-shadow:inset 0 0 16px color-mix(in srgb,var(--ltd-kind,#a78bfa) 22%,transparent),0 0 0 3px color-mix(in srgb,var(--ltd-kind,#a78bfa) 16%,transparent),0 2px 10px rgba(0,0,0,.12)}}
@keyframes ltd-thinking-spin{to{transform:rotate(360deg)}}
@keyframes ltd-prompt-pulse{0%,100%{opacity:.65;transform:translateX(0)}50%{opacity:1;transform:translateX(1px)}}
@keyframes ltd-cursor-blink{0%,45%{opacity:1}50%,100%{opacity:.15}}
@keyframes ltd-pencil-wiggle{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
@keyframes ltd-read-scan{0%,100%{transform:translateX(-1px)}50%{transform:translateX(1px)}}
@keyframes ltd-browser-eye{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes ltd-browser-mouse{0%,49%{opacity:0}50%,100%{opacity:1}}
@keyframes ltd-globe-spin{to{transform:rotate(360deg)}}
@keyframes ltd-plug-in{0%,100%{transform:translateY(-1.2px)}50%{transform:translateY(1px)}}
@keyframes ltd-node-pulse{0%,100%{opacity:.45;transform:scale(.9)}50%{opacity:1;transform:scale(1.12)}}
@keyframes ltd-agent-spin{0%,100%{transform:rotate(-8deg) scale(.96)}50%{transform:rotate(8deg) scale(1.08)}}
@keyframes ltd-clock-spin{to{transform:rotate(360deg)}}
@keyframes ltd-timeline-dot{0%,100%{transform:translateX(0)}50%{transform:translateX(-11px)}}
@keyframes ltd-check-draw{0%{stroke-dashoffset:1}40%{stroke-dashoffset:0}70%{stroke-dashoffset:0}100%{stroke-dashoffset:1}}
@keyframes ltd-doc-line{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes ltd-bow-pulse{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}
@keyframes ltd-question-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes ltd-final-border{to{background-position:-300% 0;}}
@keyframes ltd-final-halo{0%,100%{box-shadow:0 0 0 1px rgba(167,139,250,.32),0 0 14px 2px rgba(167,139,250,.20),0 0 28px 5px rgba(34,211,238,.14),0 0 42px 8px rgba(52,211,153,.08)}50%{box-shadow:0 0 0 1px rgba(34,211,238,.42),0 0 18px 3px rgba(167,139,250,.28),0 0 36px 8px rgba(34,211,238,.20),0 0 56px 12px rgba(52,211,153,.13)}}
.ltd-final-answer{position:relative}
.ltd-final-answer::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(120deg,#a78bfa,#22d3ee,#34d399,#fbbf24,#ec4899,#a78bfa);background-size:300% 100%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;pointer-events:none;z-index:2;opacity:.9;animation:ltd-final-border 6s linear infinite}
.ltd-dock .ltd-final-answer{box-shadow:0 0 0 1px rgba(167,139,250,.32),0 0 14px 2px rgba(167,139,250,.20),0 0 28px 5px rgba(34,211,238,.14),0 0 42px 8px rgba(52,211,153,.08);animation:ltd-final-halo 4.4s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.ltd-step,.ltd-input,.ltd-node-run,.ltd-node-complete,.ltd-node-complete:after,.ltd-node-complete .ltd-status-badge.done,.ltd-node-failed,.ltd-link-line,.ltd-link:after,.ltd-tools:before,.ltd-tool,.ltd-tool:before,.ltd-dot.active,.ltd-status-badge.active:before,.ltd-tool-state.active,.ltd-link-pulse,.ltd-branch-pulse,.ltd-tool-state.done,.ltd-dock.is-done .ltd-state,.ltd-dock.is-done .ltd-title:after,.ltd-plugin-badge,.ltd-memory-badge.is-live .ltd-brain,.ltd-memory-badge .ltd-brain,.ltd-task-icon.is-live,.ltd-icon-part,.ltd-thinking-dots,.ltd-tool-ico-brain .ltd-brain,.ltd-connector,.ltd-connector-head,.ltd-vlink:before,.ltd-vlink:after,.ltd-final-answer,.ltd-final-answer::before{animation:none}.ltd-body{transition:none}}
@media (prefers-reduced-motion:reduce){.ltd-connector-flow,.ltd-link-line:after,.ltd-vlink-flow{display:none}}

.ltd-toile-pill{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid #2b394d;border-radius:999px;background:#101622;color:#c8d5e6;font:inherit;font-size:12px;line-height:1;cursor:pointer;transition:border-color .16s ease,color .16s ease,background .16s ease}
.ltd-toile-pill:hover,.ltd-toile-pill:focus-visible{border-color:#38bdf8;color:#eef3fb;background:#141b27;outline:none}
.ltd-toile-pill-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:none}
.ltd-toile-pill-ico svg{width:18px;height:18px;display:block}
.ltd-toile-pill-meta{color:#8b9ab3;font-size:11px;white-space:nowrap}
.ltd-toile-view{position:relative;margin:6px 0 2px;padding:16px 18px 14px;border-radius:18px;background:#0b1017;box-shadow:0 10px 28px rgba(0,0,0,.18)}
.ltd-toile-view .ltd-toile-heading{color:#eef3fb}
.ltd-toile-view .ltd-toile-desc{color:#9aa9bf}
.ltd-toile-view .ltd-toile-meta{color:#8b9ab3}
.ltd-toile-view .ltd-toile-legend{color:#9aa9bf}
.ltd-toile-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:10px}
.ltd-toile-head-main{min-width:0;flex:1 1 360px}
.ltd-toile-kicker{font-size:10px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#38bdf8;margin-bottom:5px}
.ltd-toile-heading{margin:0 0 4px;font-size:22px;font-weight:650;letter-spacing:-.02em;line-height:1.15;color:var(--dsw-alias-label-primary,#eef3fb)}
.ltd-toile-head.is-overlay .ltd-toile-heading{font-size:27px;color:#eef3fb}
.ltd-toile-desc{margin:0;max-width:760px;font-size:12.5px;line-height:1.45;color:var(--dsw-alias-label-tertiary,#9aa9bf)}
.ltd-toile-head.is-overlay .ltd-toile-desc{font-size:14px}
.ltd-toile-meta{margin-top:6px;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8b9ab3)}
.ltd-toile-meta-k{color:#7dd3fc;font-weight:600}
.ltd-toile-head-side{display:flex;flex-direction:column;align-items:flex-end;gap:7px}
.ltd-toile-legend{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:11px;color:var(--dsw-alias-label-tertiary,#9aa9bf)}
.ltd-toile-legend span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.ltd-toile-legend i{display:inline-block}
.ltd-toile-lg-line{width:18px;height:1px;background:#5b6b82}
.ltd-toile-lg-brain{width:18px;height:1px;background:#60a5fa}
.ltd-toile-lg-src{width:6px;height:6px;border-radius:50%;background:#94a3b8}
.ltd-toile-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}
.ltd-toile-action{display:inline-flex;align-items:center;padding:4px 9px;border:1px solid #2b394d;border-radius:8px;background:#101622;color:#b7c4d6;font:inherit;font-size:10.5px;cursor:pointer;white-space:nowrap}
.ltd-toile-action:hover{border-color:#38bdf8;color:#e6f4ff}
.ltd-toile-action.is-accent{border-color:rgba(56,189,248,.5);color:#7dd3fc;background:rgba(56,189,248,.08)}
.ltd-toile-demand{display:flex;align-items:center;gap:12px;margin:2px 0 10px;padding:10px 14px;border:1px solid #3a6d9f;border-radius:14px;background:linear-gradient(160deg,#172438,#131b2a 70%);box-shadow:0 0 24px rgba(56,189,248,.08),0 6px 18px rgba(0,0,0,.25)}
.ltd-toile-target{display:inline-flex;flex:none;width:48px;height:48px;align-items:center;justify-content:center;border-radius:14px;border:1px solid rgba(125,211,252,.28);background:rgba(125,211,252,.07);color:#7dd3fc}
.ltd-toile-target svg{width:34px;height:34px;display:block;overflow:visible}
.ltd-toile-target .ring{transform-box:fill-box;transform-origin:center;animation:ltd-toile-spin 9s linear infinite}
.ltd-toile-demand-body{min-width:0;display:flex;flex-direction:column;gap:2px}
.ltd-toile-demand-k{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:650;letter-spacing:.12em;text-transform:uppercase;color:#93c5fd}
.ltd-toile-demand-dot{width:6px;height:6px;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;animation:ltd-toile-breathe 2.6s ease-in-out infinite}
.ltd-toile-demand-text{font-size:15px;line-height:1.35;font-weight:600;color:#f1f5fb}
.ltd-toile-stage{position:relative;height:600px;border:1px solid #1e2938;border-radius:18px;background:radial-gradient(ellipse at center,#121b2b 0%,#0d131d 55%,#0b1017 100%);overflow:hidden}
.ltd-toile-stage.is-wide{height:640px}
.ltd-toile-stage.is-small .ltd-toile-brain{width:240px}
.ltd-toile-stage.is-small .ltd-toile-card{width:170px;gap:4px;padding:9px 10px;border-radius:11px}
.ltd-toile-stage.is-small .ltd-toile-icon{width:42px;height:42px;border-radius:11px}
.ltd-toile-stage.is-small .ltd-toile-icon .ltd-task-svg{width:28px;height:28px}
.ltd-toile-stage.is-small .ltd-toile-title{font-size:13px}
.ltd-toile-stage.is-small .ltd-toile-sub{font-size:11px}
.ltd-toile-stage.is-small .ltd-toile-kind{font-size:8.5px}
.ltd-toile-stage.is-small .ltd-toile-cardrow{gap:7px}
.ltd-toile-stage.is-narrow{height:280px}
.ltd-toile-empty{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:4;font-size:11px;color:#8b9ab3;white-space:nowrap;pointer-events:none}
.ltd-toile-stage.is-narrow .ltd-toile-brain{width:220px}
.ltd-toile-narrow-hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;font-size:11px;color:#8b9ab3;white-space:nowrap;pointer-events:none}
.ltd-toile-glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(56,189,248,.08),transparent 46%);pointer-events:none;z-index:0}
.ltd-toile-links{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.ltd-toile-brain-btn{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;display:flex;flex-direction:column;align-items:center;padding:0;border:0;background:none;color:inherit;cursor:inherit;font:inherit}
button.ltd-toile-brain-btn{cursor:zoom-in}
.ltd-toile-brain-btn:focus-visible{outline:1px solid rgba(56,189,248,.5);outline-offset:6px;border-radius:12px}
.ltd-toile-brain{width:290px;height:auto;display:block;overflow:visible;filter:drop-shadow(0 0 22px rgba(56,189,248,.28));pointer-events:none}
.ltd-toile-stage.is-wide .ltd-toile-brain{width:600px}
.ltd-toile-brain-outline path{fill:rgba(13,22,38,.94);stroke:#38bdf8;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;opacity:.88;animation:ltd-toile-breathe 7s ease-in-out infinite}
.ltd-toile-brain-outline path:last-child{fill:none;opacity:.55}
.ltd-toile-brain-folds{fill:none;stroke:#38bdf8;stroke-width:.9;stroke-linecap:round;opacity:.34}
.ltd-toile-synlines{fill:none;stroke:#38bdf8;stroke-width:.8;opacity:.3}
.ltd-toile-syn{fill:#7dd3fc;stroke:rgba(186,230,253,.6);stroke-width:.6;animation:ltd-toile-pulse 2.6s ease-in-out infinite}
.ltd-toile-spark{fill:#bae6fd;filter:drop-shadow(0 0 4px #38bdf8)}
.ltd-toile-brain-tag{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:6px;display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap;pointer-events:none}
.ltd-toile-brain-k{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;color:#93c5fd}
.ltd-toile-brain-dot{width:6px;height:6px;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;animation:ltd-toile-breathe 2.6s ease-in-out infinite}
.ltd-toile-brain-s{font-size:11px;color:#9aa9bf}
 .ltd-toile-brain-wrap{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2}
.ltd-toile-brain-wrap .ltd-toile-brain-btn{position:relative;left:auto;top:auto;transform:none;z-index:2}
.ltd-toile-brain-wrap.is-memory .ltd-toile-brain{width:460px}
.ltd-toile-stage.is-small .ltd-toile-brain-wrap.is-memory .ltd-toile-brain{width:400px}
.ltd-toile-stage.is-wide .ltd-toile-brain-wrap.is-memory .ltd-toile-brain{width:720px}
.ltd-toile-brain{transition:width .18s ease}
.ltd-toile-stage.is-memory .ltd-toile-brain{width:460px}
.ltd-toile-stage.is-memory.is-small .ltd-toile-brain{width:400px}
.ltd-toile-stage.is-memory.is-wide .ltd-toile-brain{width:720px}
.ltd-toile-brain-wrap.is-memory .ltd-toile-brain-tag{opacity:0}
.ltd-toile-brain-radio{position:absolute;left:11%;right:11%;top:5%;bottom:16%;z-index:3;display:flex;flex-direction:column;gap:4px;padding:6px 9px;overflow:hidden;color:#dbeafe;font-size:10px;line-height:1.25;background:radial-gradient(ellipse at center,rgba(8,15,27,.94),rgba(8,15,27,.62) 68%,rgba(8,15,27,0));text-shadow:0 1px 2px rgba(0,0,0,.6)}
.ltd-toile-br-head{display:flex;align-items:baseline;gap:6px;flex:none;min-width:0}
.ltd-toile-br-title{font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#93c5fd;white-space:nowrap}
.ltd-toile-br-counts{font-size:9.5px;color:#dbeafe;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ltd-toile-br-inject{font-size:8.5px;color:#7dd3fc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:auto}
.ltd-toile-br-cols{display:flex;gap:8px;flex:1;min-height:0}
.ltd-toile-br-col{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}
.ltd-toile-br-kicker{font-size:8px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:#8fa6c4;flex:none;margin-bottom:2px}
.ltd-toile-br-kicker.is-second{margin-top:4px;padding-top:3px;border-top:1px solid rgba(56,189,248,.14)}
.ltd-toile-br-list{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;display:flex;flex-direction:column;gap:1px}
.ltd-toile-br-list.is-short{flex:0 1 46%}
.ltd-toile-br-row{display:flex;flex-direction:column;align-items:flex-start;gap:1px;flex:none;width:100%;padding:2px 4px;border:0;border-radius:4px;background:transparent;color:#dbeafe;font:inherit;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ltd-toile-br-row:hover,.ltd-toile-br-row.is-selected{background:rgba(56,189,248,.15);color:#fff}
.ltd-toile-br-rowtext{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.ltd-toile-br-sub{font-size:8.5px;color:#8fa6c4;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.ltd-toile-br-empty{font-size:9px;color:#6b7d96;padding:2px 4px}
.ltd-toile-br-detail{flex:none;max-height:38%;overflow-y:auto;padding-top:4px;border-top:1px solid rgba(56,189,248,.16);display:flex;flex-direction:column;gap:3px}
.ltd-toile-br-detailtext{font-size:9px;color:#cfdcee;line-height:1.3;overflow-wrap:anywhere}
.ltd-toile-br-detailtext b{color:#eef6ff;font-weight:650}
.ltd-toile-br-hint{font-size:8.5px;color:#6b7d96}
.ltd-toile-br-act{align-self:flex-start;border:1px solid rgba(56,189,248,.35);border-radius:5px;background:rgba(56,189,248,.1);color:#bae6fd;font:inherit;font-size:8.5px;padding:2px 6px;cursor:pointer}
.ltd-toile-br-act:hover{background:rgba(56,189,248,.22);color:#fff}
.ltd-settings{max-width:620px;display:flex;flex-direction:column;gap:18px;color:var(--dsw-alias-label-primary,#e6edf7)}
.ltd-settings-title{margin:0;font-size:18px;font-weight:600;line-height:26px}
.ltd-settings-desc{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#9aa9bf)}
.ltd-setting{display:flex;flex-direction:column;gap:6px;font-size:13px}
.ltd-setting-label{font-weight:500;color:var(--dsw-alias-label-primary,#e6edf7)}
.ltd-setting-select{box-sizing:border-box;height:40px;max-width:100%;padding:0 12px;border:.5px solid var(--dsw-alias-border-l4,#334155);border-radius:8px;background:var(--dsw-alias-bg-layer-2,#141a24);color:var(--dsw-alias-label-primary,#e6edf7);font:inherit;font-size:13px}
.ltd-setting input[type=checkbox]{width:18px;height:18px;accent-color:var(--dsw-alias-state-business-primary,#38bdf8);align-self:flex-start}
.ltd-setting-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#7f8ea3)}
.ltd-settings-error{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary,#f87171)}
 .ltd-toile-card,.ltd-toile-source,.ltd-toile-links,.ltd-toile-empty,.ltd-toile-narrow-hint{transition:opacity .16s ease}
.ltd-toile-stage.is-memory .ltd-toile-card,.ltd-toile-stage.is-memory .ltd-toile-source,.ltd-toile-stage.is-memory .ltd-toile-links,.ltd-toile-stage.is-memory .ltd-toile-empty,.ltd-toile-stage.is-memory .ltd-toile-narrow-hint{opacity:0;pointer-events:none}
.ltd-toile-stage.is-memory .ltd-toile-brain-wrap{z-index:4}
.ltd-toile-card{position:absolute;z-index:3;transform:translate(-50%,-50%);width:190px;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;gap:5px;animation:ltd-toile-card-in .42s cubic-bezier(.2,.8,.2,1) backwards;animation-delay:calc(var(--ltd-toile-i,0) * 70ms);overflow:hidden;padding:10px 11px 10px;border:1px solid #263245;border-radius:12px;background:#141b27;color:#eef3fb;text-align:left;font:inherit;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.32);transition:border-color .16s ease,box-shadow .16s ease,scale .18s ease,translate .18s ease}
.ltd-toile-card:hover,.ltd-toile-card.is-hovered,.ltd-toile-card:focus-visible{border-color:#38bdf8;box-shadow:0 10px 30px rgba(56,189,248,.16);outline:none;scale:1.025;translate:0 -2px}
.ltd-toile-card > *{position:relative;z-index:1}
.ltd-toile-card::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:linear-gradient(115deg,transparent 28%,rgba(191,239,255,.15) 50%,transparent 72%);transform:translateX(-120%);animation:ltd-toile-card-sheen 1.15s ease-out calc(var(--ltd-toile-i,0) * 70ms + .3s) 1 both}
.ltd-toile-card.is-active::after{content:"";position:absolute;inset:0;z-index:2;border-radius:inherit;border:1px solid var(--dsw-alias-state-business-primary,#38bdf8);pointer-events:none;animation:ltd-toile-active-ring 2.2s ease-in-out infinite}
.ltd-toile-card.is-picked{border-color:color-mix(in srgb,var(--ltd-kind,#38bdf8) 65%,#263245);box-shadow:0 0 0 1px color-mix(in srgb,var(--ltd-kind,#38bdf8) 30%,transparent),0 10px 28px rgba(0,0,0,.32)}
.ltd-toile-stage.is-wide .ltd-toile-card{width:260px;flex-direction:column;align-items:stretch;gap:10px;padding:12px 13px 12px;border-radius:14px}
.ltd-toile-stage.is-wide .ltd-toile-cardrow{gap:10px}
.ltd-toile-icon{display:inline-flex;flex:none;align-items:center;justify-content:center;width:48px;height:48px;box-sizing:border-box;border:1px solid color-mix(in srgb,var(--ltd-kind,#38bdf8) 42%,#2b394d);border-radius:13px;background:linear-gradient(135deg,color-mix(in srgb,var(--ltd-kind,#38bdf8) 16%,transparent),transparent 70%),#151d2a;color:var(--ltd-kind,#7dd3fc);box-shadow:inset 0 0 12px color-mix(in srgb,var(--ltd-kind,#38bdf8) 10%,transparent),0 2px 10px rgba(0,0,0,.2)}
.ltd-toile-stage.is-wide .ltd-toile-icon{width:56px;height:56px;border-radius:15px}
.ltd-toile-icon .ltd-task-svg{display:block;width:32px;height:32px;color:currentColor;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--ltd-kind,#38bdf8) 55%,transparent))}
.ltd-toile-stage.is-wide .ltd-toile-icon .ltd-task-svg{width:38px;height:38px}
.ltd-toile-cardrow{display:flex;align-items:flex-start;gap:8px;min-width:0;flex:1 1 auto}
.ltd-toile-card > .ltd-toile-kind{max-width:100%}
.ltd-toile-cardbody{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}
.ltd-toile-subcards{display:flex;flex-direction:column;gap:3px;min-width:0;margin-top:2px;padding-left:9px;border-left:1px solid color-mix(in srgb,var(--ltd-kind,#38bdf8) 30%,#263245)}
.ltd-toile-subcard{display:flex;align-items:center;gap:5px;min-width:0;padding:3px 6px;border:1px solid #2b394d;border-radius:7px;background:#101622;font-size:9.5px;line-height:1.2;color:#b7c4d6;animation:ltd-toile-sub-in .28s ease both;animation-delay:calc(var(--ltd-toile-i,0) * 70ms + .25s + var(--ltd-toile-t,0) * 45ms)}
.ltd-toile-stage.is-wide .ltd-toile-subcard{font-size:10px;padding:4px 7px}
.ltd-toile-sub-ico{flex:none;display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:4px;background:color-mix(in srgb,var(--ltd-kind,#38bdf8) 12%,transparent);color:var(--ltd-kind,#7dd3fc);font-style:normal;font-weight:700;font-size:9px;line-height:1}
.ltd-toile-sub-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ltd-toile-sub-state{flex:none;font-size:9px;color:#34d399}
.ltd-toile-subcard.is-active .ltd-toile-sub-state{color:#38bdf8}
.ltd-toile-subcard.is-failed .ltd-toile-sub-state{color:#fb7185}
.ltd-toile-sub-more{font-size:9px;color:#8b9ab3;padding-left:2px}
.ltd-toile-kind{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;font-weight:650;letter-spacing:.05em;text-transform:uppercase;color:color-mix(in srgb,var(--ltd-kind,#7dd3fc) 68%,#cbd5e1)}
.ltd-toile-stage.is-wide .ltd-toile-kind{font-size:10px}
.ltd-toile-status{flex:none;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary,#34d399)}
.ltd-toile-status.is-active{background:var(--dsw-alias-state-business-primary,#38bdf8)}
.ltd-toile-status.is-failed{background:var(--dsw-alias-state-error-primary,#fb7185)}
.ltd-toile-title{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:14px;line-height:1.22;font-weight:650;color:#eef3fb;letter-spacing:-.01em}
.ltd-toile-stage.is-wide .ltd-toile-title{font-size:15px}
.ltd-toile-sub{display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:11.5px;line-height:1.32;color:#9aa9bf}
.ltd-toile-stage.is-wide .ltd-toile-sub{font-size:12px}
.ltd-toile-source{position:absolute;z-index:3;transform:translate(-50%,-50%);animation:ltd-toile-source-in .35s ease both;animation-delay:calc(var(--ltd-toile-src-i,0) * 80ms + .2s);display:inline-flex;align-items:center;gap:5px;max-width:132px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 9px;border:1px solid #2b394d;border-radius:999px;background:#101622;color:#c8d5e6;font-size:11px;text-decoration:none;box-shadow:0 4px 12px rgba(0,0,0,.25)}
.ltd-toile-source:hover{border-color:#38bdf8;color:#e6f4ff}
.ltd-toile-source-dot{flex:none;width:5px;height:5px;border-radius:50%;background:#94a3b8}
.ltd-toile-source:hover .ltd-toile-source-dot{background:#38bdf8}
@keyframes ltd-toile-card-in{from{scale:.92;translate:0 10px}to{scale:1;translate:0 0}}
@keyframes ltd-toile-card-sheen{from{transform:translateX(-120%)}to{transform:translateX(120%)}}
@keyframes ltd-toile-active-ring{0%,100%{opacity:.18}50%{opacity:.8}}
@keyframes ltd-toile-sub-in{from{translate:0 4px}to{translate:0 0}}
@keyframes ltd-toile-source-in{from{translate:0 4px}to{translate:0 0}}
@keyframes ltd-toile-breathe{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes ltd-toile-pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes ltd-toile-spin{to{transform:rotate(360deg)}}
.ltd-toile-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:flex-start;justify-content:center;padding:28px;overflow:auto;background:rgba(4,8,15,.82);backdrop-filter:blur(8px)}
.ltd-toile-modal{position:relative;width:min(1320px,calc(100vw - 40px));box-sizing:border-box;margin:auto;padding:26px 28px 22px;border:1px solid #1f2937;border-radius:20px;background:#0b1017;box-shadow:0 30px 90px rgba(0,0,0,.65),0 0 60px rgba(56,189,248,.1);color:#eef3fb}
.ltd-toile-close{position:absolute;top:14px;right:16px;z-index:2;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:1px solid #2b394d;border-radius:9px;background:#111827;color:#cbd5e1;font:inherit;font-size:13px;cursor:pointer}
.ltd-toile-close:hover{border-color:#38bdf8;color:#e6f4ff}
.ltd-toile-modal .ltd-toile-head{flex-wrap:nowrap;align-items:flex-end;gap:24px;margin-bottom:16px}
.ltd-toile-modal .ltd-toile-head-main{flex:1 1 auto}
.ltd-toile-modal .ltd-toile-head-side{flex:none}
.ltd-toile-modal .ltd-toile-legend{font-size:12px;gap:16px}
.ltd-toile-modal .ltd-toile-actions{margin-top:2px}
.ltd-toile-modal .ltd-toile-demand{margin-top:0}
.ltd-toile-modal .ltd-toile-meta,.ltd-toile-modal .ltd-toile-legend{color:#9aa9bf}
.ltd-toile-zoom-head{display:flex;align-items:flex-start;gap:11px;margin:2px 2px 10px;padding-bottom:9px;border-bottom:1px dashed #2b394d}
.ltd-toile-zoom-head .ltd-toile-icon{width:52px;height:52px;border-radius:14px}
.ltd-toile-zoom-head .ltd-task-svg{width:35px;height:35px}
.ltd-toile-zoom-headbody{min-width:0}
.ltd-toile-zoom-kind{font-size:9.5px;font-weight:650;letter-spacing:.07em;text-transform:uppercase;color:#8b9ab3}
.ltd-toile-zoom-title{margin-top:3px;font-size:15px;line-height:1.25;font-weight:650;color:#f1f5fb}
.ltd-toile-zoom-sub{margin-top:3px;font-size:11.5px;line-height:1.35;color:#9aa9bf;display:-webkit-box;overflow:hidden;-webkit-line-clamp:2;-webkit-box-orient:vertical}
@media (prefers-reduced-motion:reduce){.ltd-toile-brain-outline path,.ltd-toile-syn,.ltd-toile-brain-dot,.ltd-toile-demand-dot,.ltd-toile-target .ring,.ltd-toile-card,.ltd-toile-subcard,.ltd-toile-source,.ltd-toile-card::before,.ltd-toile-card.is-active::after{animation:none}.ltd-toile-card{transition:none}.ltd-toile-card:hover,.ltd-toile-card.is-hovered,.ltd-toile-card:focus-visible{scale:1;translate:0 0}.ltd-toile-spark{display:none}}
`

    function textOfString(value) {
      return typeof value === 'string' ? value : ''
    }

    function contentText(content) {
      if (typeof content === 'string') return content
      if (!Array.isArray(content)) return ''
      return content.map((block) => {
        if (typeof block === 'string') return block
        if (block && typeof block.text === 'string') return block.text
        return ''
      }).join('\n')
    }

    function cleanUserText(content) {
      let text = contentText(content)
      let previous = null
      while (text !== previous) {
        previous = text
        text = text.replace(/^\s*<(relevant-memories|system-reminder|hindsight_pages|hindsight_page_refresh|hindsight_memory|hindsight_memories|hindsight_bank|hindsight_knowledge)\b[^>]*>[\s\S]*?<\/\1>\s*/i, '')
      }
      return text.trim()
    }

    function truncate(value, max) {
      const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
      return text.length > max ? text.slice(0, max - 1) + '…' : text
    }

    const MEMORY_GENERIC_LABELS = new Set(['pr', 'ci', 'sha', 'merge', 'main', 'master', 'branche', 'branch', 'commit', 'worktree', 'production', 'deploy', 'deployment', 'git', 'github', 'gitlab', 'npm', 'pnpm', 'docker', 'api', 'url', 'dom', 'ui', 'ux', 'test', 'tests', 'build', 'logs', 'log', 'run', 'issue', 'repo', 'repository', 'code', 'bug', 'fix', 'patch', 'review', 'release', 'version', 'vps', 'dev', 'prod', 'staging', 'backend', 'frontend', 'javascript', 'typescript', 'node', 'nodejs', 'sql', 'sqlite', 'html', 'css', 'json', 'file', 'files', 'fichier', 'fichiers', 'error', 'errors', 'erreur', 'erreurs', 'step', 'steps', 'task', 'tasks', 'pull request', 'request', 'serveur', 'serveur web', 'navigateur', 'utilisateur', "l'utilisateur", 'user', 'agent', 'assistant', 'plugin', 'mémoire', 'memoire', 'hindsight', 'dsh', 'session', 'conversation', 'ia', 'ai', 'config', 'en', 'fr', 'de', 'es', 'it', 'pt', 'nl', 'ja', 'zh', 'ru', 'outil', 'outils', 'port', 'ecoledigitale', "l'équipe", 'l’équipe', 'équipe', 'equipe', 'n/a'])

    function buildMemorySouvenirs(facts, payload, prompt) {
      const rawFacts = Array.isArray(facts) ? facts : []
      const normalize = (value) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
      const stripSources = (value) => normalize(value).replace(/\s*\(sources?:\s*\d+\)\s*$/i, '')
      const perFact = payload && Array.isArray(payload.perFact) ? payload.perFact : []
      const globalEntities = []
      const globalCounts = new Map()
      if (payload && Array.isArray(payload.entities)) {
        for (const entry of payload.entities) {
          if (!entry || typeof entry.name !== 'string') continue
          const name = entry.name.trim()
          if (name === '') continue
          globalCounts.set(name.toLowerCase(), { name, count: Math.max(1, Number(entry.count) || 1) })
        }
        for (const entry of Array.from(globalCounts.values()).sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name, 'fr'))) {
          globalEntities.push(entry.name)
        }
      }
      const hasWholeWord = (text, label) => {
        const value = String(label || '').trim()
        if (value.length < 2) return false
        const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        try {
          return new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '($|[^\\p{L}\\p{N}])', 'iu').test(text)
        } catch (_) {
          return text.toLowerCase().includes(value.toLowerCase())
        }
      }
      const promptWords = Array.from(new Set(String(prompt || '').toLowerCase()
        .split(/[^a-zà-ÿ0-9_]+/i)
        .filter((word) => word.length >= 4))).slice(0, 32)
      const entries = []
      for (let index = 0; index < rawFacts.length; index += 1) {
        const raw = normalize(rawFacts[index])
        if (raw === '') continue
        const sourceMatch = raw.match(/\s*\(sources?:\s*(\d+)\)\s*$/i)
        const withoutSources = sourceMatch ? raw.slice(0, sourceMatch.index).trim() : raw
        const dateMatch = withoutSources.match(/^([\s\S]*?)\s*\((\d{4}-\d{2}-\d{2})(?:[ T]\d{2}:\d{2})?[\s\S]*$/)
        const text = (dateMatch ? dateMatch[1] : withoutSources).trim()
        if (text === '') continue
        const date = dateMatch ? dateMatch[2].split('-').reverse().join('/') : null
        const sources = sourceMatch ? Number(sourceMatch[1]) : null
        const found = perFact.find((entry) => entry && typeof entry.text === 'string'
          && stripSources(entry.text) === withoutSources)
        const names = found && Array.isArray(found.entities) ? found.entities : []
        const candidates = names.length ? names : globalEntities.filter((name) => hasWholeWord(text, name))
        const sorted = candidates.slice().sort((a, b) => {
          const left = globalCounts.get(String(a).toLowerCase())
          const right = globalCounts.get(String(b).toLowerCase())
          return ((right ? right.count : 0) - (left ? left.count : 0)) || String(a).localeCompare(String(b), 'fr')
        })
        const entities = []
        const seen = new Set()
        for (const name of sorted) {
          if (typeof name !== 'string') continue
          const clean = name.trim()
          const key = clean.toLowerCase()
          if (clean.length < 3 || MEMORY_GENERIC_LABELS.has(key) || seen.has(key)) continue
          seen.add(key)
          entities.push(clean)
        }
        const lower = text.toLowerCase()
        let promptHits = 0
        for (const word of promptWords) if (lower.includes(word)) promptHits += 1
        const score = Math.min(3, entities.length) * 2 + Math.min(4, promptHits)
        entries.push({ index, text, fullText: withoutSources, date, sources, entities, score })
      }
      if (!entries.length) return []
      entries.sort((left, right) => (right.score - left.score) || (left.index - right.index))
      const picked = entries.slice(0, 6)
      const sharesEntity = (a, b) => a.entities.some((name) => b.entities.some((other) => other.toLowerCase() === name.toLowerCase()))
      let pivot = picked[0]
      let best = -1
      for (const entry of picked) {
        const links = picked.reduce((total, other) => other === entry ? total : total + (sharesEntity(entry, other) ? 1 : 0), 0)
        if (links > best) { best = links; pivot = entry }
      }
      const ordered = [pivot, ...picked.filter((entry) => entry !== pivot)]
      const wrapLabel = (value, maxChars, maxLines) => {
        const clean = String(value || '').replace(/\s+/g, ' ').trim()
        const words = clean.split(' ')
        const lines = []
        let current = ''
        for (const word of words) {
          const next = current ? current + ' ' + word : word
          if (next.length > maxChars && current) {
            lines.push(current)
            current = word
            if (lines.length >= maxLines) break
          } else {
            current = next
          }
        }
        if (current && lines.length < maxLines) lines.push(current)
        if (lines.join(' ').length < clean.length && lines.length) {
          lines[lines.length - 1] = lines[lines.length - 1].replace(/\s+\S*$/, '') + '…'
        }
        return lines.slice(0, maxLines)
      }
      const stopWords = new Set(['avec', 'pour', 'dans', 'cette', 'comme', 'mais', 'tout', 'plus', 'sans', 'avoir', 'faire', 'elle', 'elles', 'nous', 'vous', 'leur', 'leurs', 'quand', 'alors', 'aussi', 'être', 'cest', 'quoi', 'comment', 'pourquoi', 'après', 'avant', 'autre', 'autres', 'entre', 'encore', 'depuis', 'toujours', 'jamais', 'rien', 'très', 'bien', 'peut', 'doit', 'fait', 'faits', 'cela', 'celui', 'celle', 'ceux', 'celles', 'sont', 'était', 'sera', 'seront', 'ainsi', 'donc', 'lors', 'lorsque', 'partir', 'façon', 'même', 'moins', 'selon', 'sous', 'vers', 'chez', 'dont', 'apres', 'deja', 'pendant', 'autour', 'contre', 'parmi', 'hors', 'sauf', 'puis', 'ensuite', 'enfin', 'bref', 'oui', 'non', 'which', 'with', 'this', 'that', 'from', 'have', 'been', 'will', 'what', 'when', 'where', 'there', 'their', 'about', 'would', 'could', 'should', 'into', 'your', 'more', 'some', 'than', 'then', 'they', 'them', 'were', 'does', 'done', 'just', 'like', 'user', 'utilisateur', 'utilise', 'utiliser'])
      const keywordList = (value) => Array.from(new Set(String(value || '').toLowerCase().match(/[a-zà-ÿ0-9_]{4,}/g) || []))
        .filter((word) => !stopWords.has(word))
      return ordered.map((entry) => ({
        id: 'souvenir-' + entry.index,
        text: entry.text,
        fullText: entry.fullText,
        date: entry.date,
        sources: entry.sources,
        entities: entry.entities.slice(0, 5),
        keywords: keywordList(entry.text),
        lines: wrapLabel(entry.text, 16, 2),
        pivotLines: wrapLabel(entry.text, 16, 2),
        tagLine: truncate((entry.entities.length ? entry.entities : keywordList(entry.text)).slice(0, 2).join(' · '), 22),
        score: entry.score,
      }))
    }

    function isInjectedUserNode(node) {
      if (!node || node.kind !== 'user') return false
      const raw = contentText(node.content)
      return !cleanUserText(raw) && /^\s*<(?:relevant-memories|system-reminder|hindsight_pages|hindsight_page_refresh|hindsight_memory|hindsight_memories|hindsight_bank|hindsight_knowledge)\b/i.test(raw)
    }

    function isMemoryInjectionNode(node) {
      if (!node) return false
      if (node.kind === 'user' || node.kind === 'steering') {
        return /<(?:hindsight_memory|hindsight_memories|hindsight_pages|relevant-memories)\b/i.test(contentText(node.content))
      }
      if (node.kind === 'context') {
        return /memory|hindsight/i.test(String(node.producer && node.producer.label || ''))
      }
      return false
    }

    function memoryContentText(node) {
      const raw = contentText(node.content)
      const hindsight = raw.match(/<hindsight_memory[^>]*>([\s\S]*?)<\/hindsight_memory>/i)
      if (hindsight) return hindsight[1].trim()
      const pages = raw.match(/<hindsight_pages[^>]*>([\s\S]*?)<\/hindsight_pages>/i)
      if (pages) return pages[1].trim()
      const match = raw.match(/<relevant-memories[^>]*>([\s\S]*?)<\/relevant-memories>/i)
      return (match ? match[1] : raw).trim()
    }

    function extractResponseSummary(value) {
      const cleaned = String(value || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s*/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/[*_`~>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
      if (!cleaned) return ''
      const firstSentence = cleaned.match(/^(.{0,220}?[.!?])(?:\s|$)/)
      return firstSentence ? firstSentence[1] : truncate(cleaned, 220)
    }

    function cleanToileCardText(value) {
      return String(value || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s*/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/[*_`~>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    function displayResponseBody(value) {
      return String(value || '')
        .replace(/```[\w-]*\n?([\s\S]*?)```/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s*/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '• ')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*>\s?/gm, '')
        .trim()
    }

    function cleanReasoning(value) {
      return String(value || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s*/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/[*_`~>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    function extractReasoningSummary(value) {
      const cleaned = cleanReasoning(value)
      if (!cleaned) return ''
      const firstSentence = cleaned.match(/^(.{0,150}?[.!?])(?:\s|$)/)
      return firstSentence ? firstSentence[1] : truncate(cleaned, 150)
    }

    function errorSummaryOfResult(result) {
      if (!result || !result.isError) return ''
      const raw = (typeof result.error === 'string' && result.error)
        || (typeof result.message === 'string' && result.message)
        || contentText(result.content)
        || ''
      return truncate(String(raw).replace(/\s+/g, ' ').trim(), 180)
    }

    function toolKind(name) {
      const value = String(name || '').toLowerCase()
      if (/memory/.test(value)) return 'memory'
      if (/plugin/.test(value)) return 'plugin'
      if (/(bash|shell|terminal|exec|command|pwsh|^run)/.test(value)) return 'cmd'
      if (/(apply_patch|write|edit|patch|create|delete|move)/.test(value)) return 'edit'
      if (/(ego|browser)/.test(value)) return 'browser'
      if (/(context7|docs?|documentation)/.test(value)) return 'docs'
      if (/(web|http|fetch|browse|url)/.test(value)) return 'web'
      if (/(read|glob|grep|rg|search|list|find|inspect)/.test(value)) return 'read'
      if (/(^|_)present($|_)/.test(value)) return 'present'
      if (/(^|_)ask($|_)/.test(value)) return 'question'
      if (/(agent|subagent|team|delegate)/.test(value)) return 'agent'
      if (/timeline/.test(value)) return 'timeline'
      if (/todo/.test(value)) return 'todo'
      if (/(job|background|wait|schedule|timeline|todo|task)/.test(value)) return 'job'
      return 'other'
    }

    function humanizeToolName(name) {
      const value = String(name || '').replace(/^mcp__/, '').replace(/[_-]+/g, ' ').trim()
      return value ? value.charAt(0).toUpperCase() + value.slice(1) : 'un outil'
    }

    function unquoteShellWord(value) {
      const text = String(value == null ? '' : value)
      if (text.length >= 2 && ((text[0] === '"' && text[text.length - 1] === '"') || (text[0] === "'" && text[text.length - 1] === "'"))) {
        return text.slice(1, -1)
      }
      return text
    }

    function splitShellRedirections(tokens) {
      const words = []
      const redirections = []
      for (let index = 0; index < tokens.length; index++) {
        const token = String(tokens[index])
        const match = token.match(/^(\d*)(&>>|&>|<<<|<<|<>|>>|>&|<&|>|<)(.*)$/)
        if (!match) {
          words.push(token)
          continue
        }
        let target = match[3] || ''
        if (!target && index + 1 < tokens.length) {
          target = tokens[index + 1]
          index += 1
        }
        redirections.push({
          fd: match[1] || '',
          op: match[2],
          target: unquoteShellWord(target),
        })
      }
      return { words, redirections }
    }

    function isFilePathCandidate(token) {
      const value = unquoteShellWord(token)
      if (!value || value.startsWith('-') || value.startsWith('+')) return false
      if (/^[+-]?\d+$/.test(value)) return false
      if (/^[<>&|]+$/.test(value)) return false
      return true
    }

    function fileReadInsight(commandName, words, redirections) {
      const output = redirections.find((item) => {
        if (item.fd && item.fd !== '1') return false
        if (!['>', '>>', '>&', '&>', '&>>'].includes(item.op)) return false
        return !!(item.target && !/^\d+$/.test(item.target))
      })
      if (output) return { label: 'Écrit dans un fichier', subject: shortValue(baseName(output.target), 44) }
      const candidates = words.filter(isFilePathCandidate).map(unquoteShellWord)
      let file = ''
      if (commandName === 'sed' || commandName === 'awk') {
        if (candidates.length >= 2) file = candidates[candidates.length - 1]
      } else if (candidates.length) {
        file = candidates[0]
      }
      if (!file) {
        const input = redirections.find((item) => item.op === '<' && !item.fd && item.target)
        if (input) file = input.target
      }
      if (file) {
        const inPlace = commandName === 'sed' && words.some((token) => /^-[A-Za-z]*i/.test(String(token)))
        return {
          label: inPlace ? 'Modifie un fichier' : 'Lit un fichier',
          subject: shortValue(baseName(file), 44),
        }
      }
      return { label: 'Lit l’entrée standard', subject: '' }
    }

    function commandInsight(argsRaw) {
      const args = parseArgsJson(argsRaw) || {}
      const raw = firstString(args, ['command', 'cmd', 'script']).trim()
      if (!raw) return { label: 'Exécute une commande', subject: '' }
      let segment = raw
      const cdChain = raw.match(/^\s*cd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))\s*&&\s*([\s\S]+)$/)
      if (cdChain) segment = cdChain[4].trim()
      segment = segment.replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+)+/, '').trim()
      const rawTokens = segment.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || []
      const commandName = rawTokens[0] ? baseName(rawTokens[0].replace(/^["']|["']$/g, '')) : ''
      const lower = segment.toLowerCase()
      const parsed = splitShellRedirections(rawTokens.slice(1))
      const rest = parsed.words
      const redirections = parsed.redirections
      const firstArg = rest.find((token) => token && !token.startsWith('-')) || ''
      const subjectFrom = (value) => shortValue(baseName(String(value).replace(/^["']|["']$/g, '')), 44)
      if (commandName === 'node' || commandName === 'nodejs') {
        if (/(^|\s)--check(\s|$)/.test(lower)) {
          const checkArg = rest.find((token) => token && !token.startsWith('-')) || ''
          return { label: 'Vérifie la syntaxe', subject: subjectFrom(checkArg) }
        }
        if (/(^|\s)(-e|--eval)(\s|$)/.test(lower) || /--input-type=/.test(lower)) {
          if (/(readdir|statSync|stat\s*\(|\.size|du\s)/i.test(segment)) return { label: 'Mesure la taille de fichiers', subject: '' }
          if (/(fetch\s*\(|https?:\/\/)/i.test(segment)) return { label: 'Interroge un service web', subject: '' }
          return { label: 'Exécute un script Node', subject: '' }
        }
        return { label: 'Exécute un script Node', subject: firstArg ? subjectFrom(firstArg) : '' }
      }
      if (['npm', 'pnpm', 'yarn', 'bun'].includes(commandName)) {
        const sub = rest.find((token) => token && !token.startsWith('-')) || ''
        const subLower = sub.toLowerCase()
        if (/^(i|install|add)$/.test(subLower)) return { label: 'Installe les dépendances', subject: '' }
        if (subLower === 'test') return { label: 'Lance les tests', subject: '' }
        if (subLower === 'build') return { label: 'Construit le projet', subject: '' }
        if (subLower === 'run') {
          const script = rest[rest.indexOf(sub) + 1] || ''
          return { label: 'Exécute un script', subject: script ? shortValue(script, 44) : '' }
        }
        if (subLower === 'dev' || subLower === 'start') return { label: 'Démarre le projet', subject: '' }
        return { label: 'Gère les dépendances', subject: sub ? shortValue(sub, 44) : '' }
      }
      if (commandName === 'npx' || commandName === 'bunx') {
        const tool = rest.find((token) => token && !token.startsWith('-')) || ''
        if (/test|vitest|jest/i.test(tool)) return { label: 'Lance les tests', subject: tool ? subjectFrom(tool) : '' }
        return { label: 'Exécute un outil', subject: tool ? subjectFrom(tool) : '' }
      }
      if (commandName === 'git') {
        const sub = rest[0] ? rest[0].toLowerCase() : ''
        const subj = rest.slice(1).find((token) => token && !token.startsWith('-')) || ''
        if (['status', 'diff', 'log', 'show', 'branch', 'rev-parse'].includes(sub)) return { label: "Inspecte l'état Git", subject: sub === 'branch' ? shortValue(subj, 44) : '' }
        if (sub === 'add') return { label: 'Prépare les fichiers', subject: '' }
        if (sub === 'commit') return { label: 'Crée un commit', subject: '' }
        if (sub === 'push') return { label: 'Pousse la branche', subject: shortValue(subj, 44) }
        if (['pull', 'fetch'].includes(sub)) return { label: 'Synchronise le dépôt', subject: '' }
        if (['checkout', 'switch'].includes(sub)) return { label: 'Change de branche', subject: shortValue(subj, 44) }
        if (['merge', 'rebase'].includes(sub)) return { label: 'Fusionne des branches', subject: '' }
        return { label: 'Utilise Git', subject: sub ? shortValue(sub, 44) : '' }
      }
      if (commandName === 'gh') {
        const sub = rest.slice(0, 2).join(' ').toLowerCase()
        if (sub.includes('pr') && /(checks|watch)/.test(sub)) return { label: 'Vérifie l’état de la PR', subject: '' }
        if (sub.includes('pr')) return { label: 'Gère une pull request', subject: '' }
        if (sub.includes('run')) return { label: "Suit l'exécution CI", subject: '' }
        return { label: 'Utilise GitHub CLI', subject: '' }
      }
      if (['grep', 'rg', 'ag'].includes(commandName)) return { label: 'Cherche dans les fichiers', subject: firstArg ? shortValue(firstArg, 44) : '' }
      if (['find', 'ls', 'du', 'df', 'stat'].includes(commandName)) return { label: 'Inspecte les fichiers', subject: firstArg ? shortValue(baseName(firstArg), 44) : '' }
      if (['curl', 'wget'].includes(commandName)) {
        const urlMatch = segment.match(/https?:\/\/[^\s'"]+/)
        return { label: 'Interroge un service web', subject: urlMatch ? shortValue(urlMatch[0].replace(/^https?:\/\//, '').split('/')[0], 44) : '' }
      }
      if (['cat', 'head', 'tail', 'sed', 'awk', 'less'].includes(commandName)) return fileReadInsight(commandName, rest, redirections)
      if (['python', 'python3'].includes(commandName)) {
        if (/(^|\s)(-c|--command)(\s|$)/.test(lower)) return { label: 'Exécute un script Python', subject: '' }
        return { label: 'Exécute un script Python', subject: firstArg ? shortValue(baseName(firstArg), 44) : '' }
      }
      if (commandName === 'cd') return { label: 'Se place dans un dossier', subject: firstArg ? shortValue(baseName(firstArg), 44) : '' }
      if (commandName === 'sleep') return { label: 'Attend', subject: firstArg ? shortValue(firstArg, 44) : '' }
      if (['bash', 'sh', 'zsh'].includes(commandName)) return { label: 'Exécute un script Shell', subject: '' }
      if (commandName === 'sqlite3') return { label: 'Interroge une base SQLite', subject: firstArg ? shortValue(baseName(firstArg), 44) : '' }
      if (['psql', 'mysql', 'mariadb'].includes(commandName)) return { label: 'Interroge une base de données', subject: firstArg ? shortValue(firstArg, 44) : '' }
      if (['mkdir', 'rm', 'cp', 'mv', 'touch', 'chmod', 'chown'].includes(commandName)) return { label: 'Modifie des fichiers', subject: firstArg ? shortValue(baseName(firstArg), 44) : '' }
      if (commandName === 'echo') return { label: 'Affiche du texte', subject: shortValue(rest.join(' ').replace(/^["']|["']$/g, ''), 44) }
      return { label: 'Exécute une commande', subject: commandName ? shortValue(commandName, 44) : '' }
    }

    function toolLabelRaw(name, argsRaw) {
      if (toolKind(name) === 'plugin') {
        const args = parseArgsJson(argsRaw) || {}
        const action = String(args.action || '').toLowerCase()
        if (action === 'set_plugin') return args.enabled === false ? 'Désactive' : 'Active'
        if (action === 'install_bundle') return 'Installe'
        if (action === 'remove_bundle' || action === 'delete') return 'Retire'
        if (action === 'update') return 'Met à jour'
        if (action === 'list_plugins') return 'Liste les plugins'
        if (action === 'get_plugin' || action === 'get') return 'Lit'
        return 'Gère'
      }
      switch (toolKind(name)) {
        case 'memory': return 'Cherche en mémoire'
        case 'cmd': return commandInsight(argsRaw).label
        case 'edit': return 'Modifie'
        case 'browser': {
          const nameLower = String(name || '').toLowerCase()
          if (/navigate|goto|open/.test(nameLower)) return 'Ouvre une page'
          if (/click|tap|press/.test(nameLower)) return 'Clique dans la page'
          if (/fill|type|input/.test(nameLower)) return 'Remplit un champ'
          if (/screenshot|capture/.test(nameLower)) return 'Prend une capture'
          if (/snapshot|observe|info|state/.test(nameLower)) return 'Observe la page'
          if (/wait/.test(nameLower)) return 'Attend la page'
          return 'Utilise le navigateur'
        }
        case 'docs': return 'Consulte la documentation'
        case 'web': return 'Cherche sur le web'
        case 'read': return 'Lit'
        case 'agent': return 'Délègue'
        case 'timeline': {
          const nameLower = String(name || '').toLowerCase()
          if (/timeline_(tree|pull)/.test(nameLower)) return 'Consulte la chronologie'
          if (/timeline_tasks/.test(nameLower)) return 'Met à jour les tâches'
          return 'Gère la chronologie'
        }
        case 'todo': return 'Met à jour les tâches'
        case 'job': {
          const nameLower = String(name || '').toLowerCase()
          if (/wait/.test(nameLower)) return 'Attend une tâche'
          if (/kill|stop|cancel/.test(nameLower)) return 'Arrête une tâche'
          if (/schedule/.test(nameLower)) return 'Planifie une tâche'
          if (/background/.test(nameLower)) return 'Lance une tâche en arrière-plan'
          return 'Gère une tâche en arrière-plan'
        }
        case 'present': return 'Présente'
        case 'question': return 'Demande'
        default: return 'Utilise'
      }
    }
    function toolLabel(name, argsRaw) {
      return tr(toolLabelRaw(name, argsRaw))
    }

    function parseArgsJson(raw) {
      if (raw == null || typeof raw !== 'string') return null
      try {
        const value = JSON.parse(raw)
        return value && typeof value === 'object' && !Array.isArray(value) ? value : null
      } catch (error) {
        return null
      }
    }

    function shortValue(value, max) {
      const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
      return text.length > max ? text.slice(0, max - 1) + '…' : text
    }

    function baseName(value) {
      const text = String(value || '').replace(/\\/g, '/')
      const parts = text.split('/')
      return parts[parts.length - 1] || text
    }

    function firstString(args, keys) {
      for (const key of keys) {
        const value = args[key]
        if (typeof value === 'string' && value.trim()) return value
      }
      return ''
    }

    function pluginName(args) {
      const target = firstString(args, ['target', 'name', 'plugin', 'uuid'])
      if (target) {
        const cleaned = target.replace(/^include:/, '')
        return cleaned.includes('/') ? baseName(cleaned) : cleaned
      }
      return ''
    }

    function patchFiles(args) {
      const input = typeof args.input === 'string' ? args.input
        : typeof args.patch === 'string' ? args.patch : ''
      if (!input) return []
      const files = []
      const lines = input.split('\n')
      for (const line of lines) {
        const match = line.match(/^\*\*\* (?:Add|Update|Delete) File:\s*(.+)$/)
        if (match && files.indexOf(match[1]) < 0) files.push(match[1])
      }
      return files
    }

    function toolSubject(name, argsRaw) {
      const args = parseArgsJson(argsRaw)
      if (!args) {
        return toolKind(name) === 'other' ? humanizeToolName(name) : ''
      }
      const kind = toolKind(name)
      if (kind === 'plugin') return shortValue(pluginName(args), 44)
      if (kind === 'cmd') return commandInsight(argsRaw).subject
      if (kind === 'edit') {
        const files = patchFiles(args)
        const single = firstString(args, ['path', 'file_path', 'file'])
        if (files.length === 1) return shortValue(baseName(files[0]), 44)
        if (files.length > 1) return tr(files.length + ' fichiers')
        return single ? shortValue(baseName(single), 44) : ''
      }
      if (kind === 'read') return shortValue(baseName(firstString(args, ['path', 'file_path', 'filePath', 'file', 'filename', 'pattern', 'query'])), 44)
      if (kind === 'web') {
        const value = firstString(args, ['query', 'url'])
        return shortValue(value.replace(/^https?:\/\//, ''), 44)
      }
      if (kind === 'memory') return shortValue(firstString(args, ['query', 'content', 'name']), 44)
      if (kind === 'docs') return shortValue(firstString(args, ['query', 'library', 'libraryName']), 44)
      if (kind === 'browser') return shortValue(firstString(args, ['url', 'action', 'query']), 44)
      if (kind === 'agent') return shortValue(firstString(args, ['description', 'name', 'prompt']), 44)
      if (kind === 'timeline') return shortValue(firstString(args, ['title', 'name', 'tree', 'treeId', 'taskId']), 44)
      if (kind === 'todo') return shortValue(firstString(args, ['title', 'content', 'name']), 44)
      if (kind === 'job') return shortValue(firstString(args, ['name', 'description', 'id']), 44)
      if (kind === 'present') {
        const files = Array.isArray(args.files) ? args.files : Array.isArray(args.paths) ? args.paths : []
        if (files.length) return files.length === 1 ? shortValue(baseName(files[0]), 44) : tr(files.length + ' fichiers')
        return shortValue(firstString(args, ['path']), 44)
      }
      if (kind === 'question') {
        const questions = Array.isArray(args.questions) ? args.questions : []
        const question = questions[0] && typeof questions[0].question === 'string' ? questions[0].question : ''
        return shortValue(firstString(args, ['question']) || question, 44)
      }
      const generic = firstString(args, ['description', 'query', 'name', 'path', 'action'])
      return shortValue(generic || humanizeToolName(name), 44)
    }

    function formatDuration(ms) {
      if (ms == null) return ''
      if (ms < 1000) return Math.round(ms) + ' ms'
      if (ms < 60000) return (ms / 1000).toFixed(1) + ' s'
      return Math.floor(ms / 60000) + ' min ' + Math.round((ms % 60000) / 1000) + ' s'
    }

    function toolGlyph(name) {
      return {
        cmd: '>_', web: '◎', edit: '✎', read: '⌕', agent: '✦', job: '⏱',
        memory: '◈', plugin: '◉', browser: '◍', docs: '▤', present: '▣', question: '?',
        timeline: '≡', todo: '☑', other: '◆',
      }[toolKind(name)] || '◆'
    }

    const P = (d) => ({ tag: 'path', attrs: { d } })
    const BRAIN_SHAPES = [
      P('M12 5.2c-.6-.7-1.5-1.1-2.5-1.1-1.8 0-3.2 1.4-3.2 3.1 0 .3 0 .6.1.8-1.1.6-1.8 1.8-1.8 3 0 1.3.7 2.5 1.9 3.1-.1.3-.1.6-.1.9 0 1.7 1.4 3.1 3.2 3.1 1 0 1.9-.4 2.5-1.1V5.2Z'),
      P('M12 5.2c.6-.7 1.5-1.1 2.5-1.1 1.8 0 3.2 1.4 3.2 3.1 0 .3 0 .6-.1.8 1.1.6 1.8 1.8 1.8 3 0 1.3-.7 2.5-1.9 3.1.1.3.1.6.1.9 0 1.7-1.4 3.1-3.2 3.1-1 0-1.9-.4-2.5-1.1V5.2Z'),
      P('M12 5.2v11.6'),
      P('M8 9c.9.2 1.6.8 2 1.6'),
      P('M16 9c-.9.2-1.6.8-2 1.6'),
      P('M7.5 14.8c.8-.1 1.5-.6 2-1.4'),
      P('M16.5 14.8c-.8-.1-1.5-.6-2-1.4'),
    ]
    const TASK_ICON_SHAPES = {
      response: [
        P('M4 5h16v10H9l-5 4V5Z'),
        P('M8 10l2.5 2.5L16 8'),
      ],
      cmd: [
        { tag: 'rect', attrs: { x: 3, y: 4, width: 18, height: 16, rx: 3 } },
        P('M7 9l3 3-3 3'),
        P('M12 15h5'),
      ],
      edit: [
        P('M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z'),
        P('M13.5 7.5l3 3'),
      ],
      read: [
        { tag: 'circle', attrs: { cx: 10.5, cy: 10.5, r: 5.5 } },
        P('M15 15l5 5'),
      ],
      web: [
        { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8 } },
        { tag: 'ellipse', attrs: { cx: 12, cy: 12, rx: 3.5, ry: 8 } },
        P('M4 12h16'),
      ],
      plugin: [
        P('M9 3v5'),
        P('M15 3v5'),
        P('M7 8h10v3a5 5 0 0 1-10 0V8Z'),
        P('M12 16v5'),
      ],
      mcp: [
        { tag: 'circle', attrs: { cx: 7, cy: 7, r: 2.5 } },
        { tag: 'circle', attrs: { cx: 17, cy: 17, r: 2.5 } },
        P('M9 9l6 6'),
      ],
      agent: [
        P('M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z'),
      ],
      job: [
        { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8 } },
        P('M12 7v5l3 2'),
      ],
      timeline: [
        P('M4 7h16'),
        P('M4 12h10'),
        P('M4 17h13'),
        { tag: 'circle', attrs: { cx: 18, cy: 12, r: 2 } },
      ],
      todo: [
        { tag: 'rect', attrs: { x: 4, y: 4, width: 16, height: 16, rx: 3 } },
        P('M8 12l2.5 2.5L16 8'),
      ],
      docs: [
        P('M7 3h7l4 4v14H7z'),
        P('M14 3v4h4'),
        P('M9 12h6'),
        P('M9 16h4'),
      ],
      browser: [
        { tag: 'rect', attrs: { x: 3, y: 4, width: 18, height: 16, rx: 2.5 } },
        P('M3 8.5h18'),
        P('M6 6.2h5'),
        P('M6.8 14.2c1.4-2.1 3.2-3.2 5.2-3.2s3.8 1.1 5.2 3.2c-1.4 2.1-3.2 3.2-5.2 3.2s-3.8-1.1-5.2-3.2Z'),
        { tag: 'circle', attrs: { cx: 12, cy: 14.2, r: 1.9 } },
        { tag: 'rect', attrs: { x: 9, y: 10.5, width: 6, height: 8.5, rx: 3 } },
        P('M12 12v1.8'),
      ],
      present: [
        { tag: 'rect', attrs: { x: 4, y: 8, width: 16, height: 12, rx: 2 } },
        P('M12 8v12'),
        P('M8 8c0-2 1.5-3 4-3s4 1 4 3'),
      ],
      question: [
        { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8 } },
        P('M9.5 9a2.5 2.5 0 1 1 4.5 1.7c-.8.7-2 1.2-2 2.8'),
        P('M12 17h.01'),
      ],
      other: [
        { tag: 'circle', attrs: { cx: 12, cy: 12, r: 7 } },
        P('M12 8v8'),
        P('M8 12h8'),
      ],
    }

    function strokedIcon(shapes, className, iconKind) {
      return h('svg', {
        className,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        focusable: 'false',
        'aria-hidden': true,
      }, shapes.map((shape, index) => h(shape.tag, {
        ...shape.attrs,
        pathLength: 1,
        className: 'ltd-icon-part ltd-part-' + iconKind + '-' + index,
        key: index,
      })))
    }

    function brainIcon(className) {
      return strokedIcon(BRAIN_SHAPES, className, 'brain')
    }

    function thinkingIcon(className) {
      const head = 'M8 22v-2.6c0-1.4-.8-2.5-2-3.2C4.7 15.3 4 13.3 4 11.2 4 6.6 7.2 3 11.4 3c3.6 0 6.4 2.2 7.2 5.2l2.1 1.1c.6.3.7 1 .2 1.5l-1.5 1.5c-.3.3-.4.8-.2 1.2.3.6.5 1.3.5 2 0 1.5-1.2 2.6-2.6 2.6h-.7V22Z'
      const dots = [
        [12, 6.5], [14.83, 7.67], [16, 10.5], [14.83, 13.33],
        [12, 14.5], [9.17, 13.33], [8, 10.5], [9.17, 7.67],
      ]
      return h('svg', {
        className,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        focusable: 'false',
        'aria-hidden': true,
      },
      h('path', { d: head, className: 'ltd-thinking-head' }),
      h('g', { className: 'ltd-thinking-dots' },
        dots.map(([cx, cy], index) => h('circle', { cx, cy, r: 1.3, className: 'ltd-thinking-dot', key: index }))))
    }

    function stepTaskKind(step) {
      if (step.tools && step.tools.length) {
        const rawName = String(step.tools[0].name || '')
        if (rawName.indexOf('mcp__') === 0) return 'mcp'
        return toolKind(rawName)
      }
      if (step.responseSummary) return 'response'
      if (step.reasoningSummary) return 'reflection'
      return 'other'
    }

    function taskTitle(kind) {
      return tr({
        reflection: 'Réflexion',
        response: 'Réponse',
        cmd: 'Commande',
        edit: 'Modification de fichiers',
        read: 'Lecture de fichiers',
        web: 'Recherche web',
        plugin: 'Plugin',
        mcp: 'Connecteur MCP',
        memory: 'Mémoire',
        agent: 'Agent',
        job: 'Tâche en arrière-plan',
        timeline: 'Chronologie',
        todo: 'Tâches',
        docs: 'Documentation',
        browser: 'Navigateur',
        present: 'Livrable',
        question: 'Question',
        other: 'Outil',
      }[kind] || 'Tâche')
    }

    function taskIcon(kind) {
      if (kind === 'reflection') return thinkingIcon('ltd-task-svg')
      if (kind === 'memory') return brainIcon('ltd-task-svg')
      return strokedIcon(TASK_ICON_SHAPES[kind] || TASK_ICON_SHAPES.other, 'ltd-task-svg', kind)
    }

    function summarizeStep(text, tools, streaming) {
      const labels = []
      for (const tool of tools) {
        const label = toolLabel(tool.name, tool.args) + (tool.subject ? ' ' + tool.subject : '')
        if (labels.indexOf(label) < 0) labels.push(label)
      }
      const hasText = !!(text && String(text.text || '').trim())
      const hasReasoning = !!(text && String(text.reasoning || '').trim())
      const content = text && Array.isArray(text.content) ? text.content : []
      const hasContent = content.length > 0
      const chars = hasText ? String(text.text).trim().length : 0
      const detail = []
      if (hasReasoning) detail.push(tr('réflexion'))
      if (hasText) detail.push(tr(chars + ' car.'))
      let label
      if (labels.length) {
        label = labels.slice(0, 2).join(' · ') + (labels.length > 2 ? ' +' + (labels.length - 2) + ' action' + (labels.length - 2 > 1 ? 's' : '') : '')
      } else if (streaming) {
        label = hasText ? 'Réponse en cours…' : hasReasoning ? 'Réflexion en cours…' : '…'
      } else if (hasContent) {
        label = 'Réponse'
      } else if (hasReasoning) {
        label = 'Réflexion'
      } else {
        label = '—'
      }
      const responseSummary = !streaming && !labels.length && hasText
        ? extractResponseSummary(text.text)
        : ''
      const responseFull = !streaming && !labels.length && hasText
        ? String(text.text).trim()
        : ''
      const responseContent = !streaming && !labels.length && hasContent ? content : []
      const reasoningSummary = hasReasoning ? extractReasoningSummary(text.reasoning) : ''
      const reasoningFull = hasReasoning ? truncate(cleanReasoning(text.reasoning), 4000) : ''
      return { label, detail: detail.join(' · '), assistantText: hasText ? String(text.text).trim() : '', responseSummary, responseFull, responseContent, reasoningSummary, reasoningFull }
    }

    function pluginNamesForTools(tools) {
      const names = []
      const add = (value) => {
        if (value && names.indexOf(value) < 0) names.push(value)
      }
      for (const tool of tools) {
        const rawName = String(tool.name || '')
        if (rawName.indexOf('mcp__') === 0) {
          const parts = rawName.split('__')
          const server = parts[1] ? parts[1].replace(/_/g, '-') : ''
          add(server ? 'MCP · ' + server : 'MCP')
          continue
        }
        const kind = toolKind(tool.name)
        if (kind === 'plugin' && tool.subject) add(tool.subject)
        else if (kind === 'memory') add(tr('Mémoire'))
        else if (kind === 'docs') add(tr('Documentation'))
        else if (kind === 'browser') add(tr('Navigateur'))
        else if (kind === 'timeline') add(tr('Chronologie'))
        else if (kind === 'todo') add(tr('Tâches'))
        else if (kind === 'job') add(tr('Tâches en arrière-plan'))
      }
      return names.slice(0, 2)
    }

    function blocksOf(blocks) {
      let text = ''
      let reasoning = ''
      const content = []
      for (const block of blocks || []) {
        if (!block) continue
        if (block.kind === 'text' && block.text) {
          text += (text ? '\n' : '') + block.text
          if (String(block.text).trim()) content.push({ kind: 'text', text: block.text })
        }
        if (block.kind === 'reasoning' && block.text) reasoning += (reasoning ? '\n' : '') + block.text
        if (block.kind === 'image' && block.attachment) {
          content.push({ kind: 'image', attachment: block.attachment })
        } else if (block.kind !== 'text' && block.kind !== 'reasoning' && block.kind !== 'tool-call') {
          content.push({ kind: 'other', block: block.block !== undefined ? block.block : block })
        }
      }
      return { text, reasoning, content }
    }

    function buildSchema(snapshot, running) {
      if (!snapshot) return null
      const nodes = Array.isArray(snapshot.eventNodes) ? snapshot.eventNodes : []
      const partial = snapshot.partial || null
      const runningCalls = Array.isArray(snapshot.runningCalls) ? snapshot.runningCalls : []
      if (!nodes.length && !partial && !runningCalls.length) return null

      let lastFinalTurn = 0
      for (const node of nodes) {
        if (node && node.kind === 'assistant' && typeof node.turn === 'number') lastFinalTurn = Math.max(lastFinalTurn, node.turn)
      }
      let lastTurn = lastFinalTurn
      if (partial && typeof partial.turn === 'number') lastTurn = Math.max(lastTurn, partial.turn)
      for (const call of runningCalls) if (call && typeof call.turn === 'number') lastTurn = Math.max(lastTurn, call.turn)

      let lastUserIndex = -1
      let lastAssistantIndex = -1
      for (let i = nodes.length - 1; i >= 0; i--) {
        const node = nodes[i]
        if (lastUserIndex < 0 && (node.kind === 'user' || node.kind === 'steering') && !isInjectedUserNode(node)) lastUserIndex = i
        if (lastAssistantIndex < 0 && node.kind === 'assistant') lastAssistantIndex = i
        if (lastUserIndex >= 0 && lastAssistantIndex >= 0) break
      }

      let turn = lastTurn
      let pending = false
      const waitingForModel = running && lastUserIndex > lastAssistantIndex && !partial && !runningCalls.length
      if (waitingForModel) {
        turn = Math.max(lastFinalTurn, lastTurn) + 1
        pending = true
      } else if (lastTurn === 0 && !partial) {
        return null
      }
      let prompt = ''
      if (pending) {
        if (lastUserIndex >= 0) prompt = cleanUserText(nodes[lastUserIndex].content)
      } else {
        const assistants = nodes.filter((node) => node.kind === 'assistant' && node.turn === turn)
        const firstAssistant = assistants[0]
        if (firstAssistant) {
          const firstIndex = nodes.indexOf(firstAssistant)
          let previousAssistantIndex = -1
          for (let i = firstIndex - 1; i >= 0; i--) {
            if (nodes[i].kind === 'assistant') { previousAssistantIndex = i; break }
          }
          for (let i = firstIndex - 1; i > previousAssistantIndex; i--) {
            const node = nodes[i]
            if ((node.kind === 'user' || node.kind === 'steering') && !isInjectedUserNode(node)) {
              prompt = cleanUserText(node.content)
              break
            }
          }
        }
        if (!prompt && lastUserIndex >= 0 && (!firstAssistant || lastUserIndex > lastAssistantIndex)) {
          prompt = cleanUserText(nodes[lastUserIndex].content)
        }
      }

      let previousTurnAssistantIndex = -1
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]
        if (node.kind === 'assistant' && typeof node.turn === 'number' && node.turn < turn) previousTurnAssistantIndex = i
      }
      let firstCurrentAssistantIndex = -1
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]
        if (node.kind === 'assistant' && node.turn === turn) { firstCurrentAssistantIndex = i; break }
      }
      const contextEnd = firstCurrentAssistantIndex >= 0 ? firstCurrentAssistantIndex : nodes.length
      const memoryContexts = []
      for (let i = previousTurnAssistantIndex + 1; i < contextEnd; i++) {
        const node = nodes[i]
        if (isMemoryInjectionNode(node)) {
          const text = memoryContentText(node)
          if (text) memoryContexts.push(text)
        }
      }
      // Hindsight does not inject memories on every turn; reuse the last injected
      // memory of the session so the memory map stays visible between injections.
      let memoryContextTurn = null
      if (!memoryContexts.length) {
        for (let i = contextEnd - 1; i >= 0; i--) {
          const node = nodes[i]
          if (!isMemoryInjectionNode(node)) continue
          const text = memoryContentText(node)
          if (!text || /No Hindsight pages yet/i.test(text)) continue
          memoryContexts.push(text)
          if (typeof node.turn === 'number') {
            memoryContextTurn = node.turn
          } else {
            for (let j = i; j >= 0; j--) {
              if (nodes[j] && nodes[j].kind === 'assistant' && typeof nodes[j].turn === 'number') {
                memoryContextTurn = nodes[j].turn
                break
              }
            }
          }
          break
        }
      }

      const resultByCall = new Map()
      for (const node of nodes) if (node && node.kind === 'tool-result') resultByCall.set(node.callId, node)
      const runningByCall = new Map()
      for (const call of runningCalls) runningByCall.set(call.callId, call)
      const seenCalls = new Set()

      function collectTool(block, depth, out) {
        if (!block || block.callId == null || seenCalls.has(block.callId)) return
        seenCalls.add(block.callId)
        const result = resultByCall.get(block.callId)
        const inFlight = runningByCall.get(block.callId)
        const name = block.name || (inFlight && inFlight.name) || (result && result.call && result.call.name) || 'tool'
        const args = block.argsRaw != null ? block.argsRaw
          : (inFlight && inFlight.argsRaw != null ? inFlight.argsRaw
            : (result && result.call && result.call.argsRaw != null ? result.call.argsRaw : ''))
        const status = result ? (result.isError ? 'failed' : 'done') : 'active'
        const startTime = result ? result.callTime : (inFlight ? inFlight.time : null)
        const endTime = result ? result.time : null
        const durationMs = result && startTime != null && endTime != null ? Math.max(0, endTime - startTime) : null
        const error = errorSummaryOfResult(result)
        out.push({
          callId: block.callId,
          depth,
          name,
          subject: toolSubject(name, String(args || '')),
          args: String(args || ''),
          status,
          durationMs,
          startTime,
          endTime,
          error,
        })
        const children = (result && result.subCalls) || (inFlight && inFlight.subCalls) || []
        for (const child of children) collectTool(child, depth + 1, out)
      }

      function runningTool(call) {
        const name = call.name || 'tool'
        const args = String(call.argsRaw || '')
        return {
          callId: call.callId,
          depth: 0,
          name,
          subject: toolSubject(name, args),
          args,
          status: 'active',
          durationMs: null,
          startTime: call.time != null ? call.time : null,
          endTime: null,
          error: '',
        }
      }

      const steps = []
      let stepNumber = 0
      if (!pending) {
        const assistants = nodes.filter((node) => node.kind === 'assistant' && node.turn === turn)
        for (const node of assistants) {
          stepNumber += 1
          const text = blocksOf(node.blocks)
          const tools = []
          for (const block of node.blocks || []) if (block && block.kind === 'tool-call') collectTool(block, 0, tools)
          const active = tools.some((tool) => tool.status === 'active')
          const failed = tools.some((tool) => tool.status === 'failed')
          const summary = summarizeStep(text, tools, false)
          const plugins = pluginNamesForTools(tools)
          let errorSummary = ''
          for (const tool of tools) if (tool.error) { errorSummary = tool.error; break }
          if (!errorSummary && failed) errorSummary = tr('Un outil a échoué.')
          if (!errorSummary && node.interrupted) errorSummary = tr('Étape interrompue.')
          steps.push({
            id: 'step-' + (node.seq != null ? node.seq : stepNumber),
            number: stepNumber,
            status: node.interrupted || failed ? 'failed' : (active ? 'active' : 'done'),
            running: false,
            text: summary.label,
            detail: summary.detail,
            assistantText: summary.assistantText,
            responseSummary: summary.responseSummary,
            responseFull: summary.responseFull,
            responseContent: summary.responseContent,
            reasoningSummary: summary.reasoningSummary,
            reasoningFull: summary.reasoningFull,
            errorSummary,
            plugins,
            tools,
          })
        }
      }

      if (partial && (pending || partial.turn === turn)) {
        stepNumber += 1
        const text = blocksOf(partial.blocks)
        const tools = []
        for (const block of partial.blocks || []) if (block && block.kind === 'tool-call') collectTool(block, 0, tools)
        const summary = summarizeStep(text, tools, true)
        const plugins = pluginNamesForTools(tools)
        steps.push({
          id: 'partial',
          number: stepNumber,
          status: 'active',
          running: true,
          text: summary.label,
          detail: summary.detail,
          assistantText: summary.assistantText,
          responseSummary: summary.responseSummary,
          responseFull: summary.responseFull,
          responseContent: summary.responseContent,
          reasoningSummary: summary.reasoningSummary,
          reasoningFull: summary.reasoningFull,
          errorSummary: '',
          plugins,
          tools,
        })
      }

      for (const call of runningCalls) {
        if (seenCalls.has(call.callId)) continue
        if (typeof call.turn === 'number' && call.turn !== turn) continue
        const item = runningTool(call)
        const last = steps[steps.length - 1]
        if (last) last.tools.push(item)
        else {
          stepNumber += 1
          steps.push({ id: 'running-' + stepNumber, number: stepNumber, status: 'active', running: true, text: 'Appel d’outil en cours…', detail: '', assistantText: '', responseSummary: '', responseFull: '', responseContent: [], reasoningSummary: '', reasoningFull: '', errorSummary: '', plugins: pluginNamesForTools([item]), tools: [item] })
        }
      }

      if (!steps.length && !pending && !prompt) return null
      const toolCount = steps.reduce((total, step) => total + step.tools.length, 0)
      const active = !!running
      const stats = { done: 0, failed: 0, active: 0 }
      for (const step of steps) for (const tool of step.tools) if (stats[tool.status] != null) stats[tool.status] += 1
      return { turn, prompt, memoryContexts, memoryContextTurn, steps, pending, toolCount, active, stats }
    }

    function readPref(key, fallback) {
      try {
        if (typeof localStorage === 'undefined') return fallback
        const value = localStorage.getItem(key)
        return value == null ? fallback : value === '1'
      } catch (error) {
        return fallback
      }
    }

    function writePref(key, value) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value ? '1' : '0')
      } catch (error) {}
    }

    function parallelToolCount(tools) {
      const roots = tools.filter((tool) => tool.depth === 0)
      if (roots.length < 2) return 0
      let active = 0
      const events = []
      for (const tool of roots) {
        if (tool.status === 'active') active += 1
        if (tool.startTime == null) continue
        const end = tool.endTime != null
          ? tool.endTime
          : (tool.status === 'active' ? Number.POSITIVE_INFINITY : null)
        if (end == null) continue
        events.push([tool.startTime, 1], [end, -1])
      }
      let max = active
      let current = 0
      events.sort((a, b) => a[0] === b[0] ? a[1] - b[1] : (a[0] < b[0] ? -1 : 1))
      for (const event of events) {
        current += event[1]
        if (current > max) max = current
      }
      return max
    }

    function pendingQuestionOf(steps) {
      for (let stepIndex = steps.length - 1; stepIndex >= 0; stepIndex--) {
        const step = steps[stepIndex]
        const tools = Array.isArray(step.tools) ? step.tools : []
        for (let toolIndex = tools.length - 1; toolIndex >= 0; toolIndex--) {
          const tool = tools[toolIndex]
          if (!tool || tool.status !== 'active' || toolKind(tool.name) !== 'question') continue
          let args = {}
          try {
            args = JSON.parse(tool.args || '{}')
          } catch (error) {
            args = {}
          }
          const source = Array.isArray(args.questions) ? args.questions : []
          const questions = source.map((item) => {
            const value = item && typeof item === 'object' ? item : {}
            const options = Array.isArray(value.options) ? value.options.map((option) => {
              if (typeof option === 'string') return { label: option, description: '' }
              const entry = option && typeof option === 'object' ? option : {}
              return {
                label: String(entry.label || ''),
                description: entry.description ? String(entry.description) : '',
              }
            }) : []
            return {
              id: value.id ? String(value.id) : '',
              header: value.header ? String(value.header) : '',
              question: String(value.question || ''),
              multiSelect: !!value.multi_select,
              options,
            }
          }).filter((value) => value.question || value.header || value.options.length)
          if (questions.length) return { step, tool, questions }
        }
      }
      return null
    }

    function localPathMediaUrl(base, value) {
      let path
      try {
        path = decodeURIComponent(String(value).split(/[?#]/u)[0] ?? '')
      } catch (error) {
        return undefined
      }
      if ((!/^https?:/u.test(base) && !String(base).startsWith('dsh-app://app/'))
        || !(path.startsWith('/') || /^[A-Za-z]:[/\\]/u.test(path))
        || /^[/\\]{2}/u.test(path)
        || /[\u0000-\u001f\u007f]/u.test(path)) return undefined
      try {
        return new URL('api/file?path=' + encodeURIComponent(path), base).href
      } catch (error) {
        return undefined
      }
    }

    function stringifyBlock(value) {
      try {
        return JSON.stringify(value, null, 2) || String(value)
      } catch (error) {
        return String(value)
      }
    }

    const TRAJECTORY_CHAT_KIND = 'sillage'
    const trajectoryChatNodeDefinition = {
      kind: TRAJECTORY_CHAT_KIND,
      target: 'chat',
      match: (event) => {
        if (event.type === 'step/start' && event.data.step === 1) {
          return { id: String(event.data.turn), role: 'start' }
        }
        if ((event.type === 'assistant/live-chunk' || event.type === 'assistant/message'
          || event.type === 'assistant/attempt') && event.data.step === 1) {
          return { id: String(event.data.turn), role: 'update' }
        }
        return null
      },
      start: (_context, match) => ({
        turn: match.event.data.turn,
        seq: match.event.seq,
        time: match.event.time,
        anchorSeq: null,
      }),
      update: (context, match) => {
        if (context.state.anchorSeq != null) return context.state
        if ((match.event.type === 'assistant/live-chunk' || match.event.type === 'assistant/message'
          || match.event.type === 'assistant/attempt') && match.event.data.step === 1) {
          return { ...context.state, anchorSeq: match.event.seq - 0.1 }
        }
        return context.state
      },
      buildViewNode: (context) => {
        if (context.state === undefined || context.state.anchorSeq == null) return null
        return {
          key: context.key,
          kind: TRAJECTORY_CHAT_KIND,
          id: context.id,
          target: 'chat',
          anchorSeq: context.state.anchorSeq,
          location: context.start?.location ?? { kind: 'unresolved' },
          groupTree: 'turn',
          visibility: 'visible',
          data: {
            turn: context.state.turn,
            seq: context.state.seq,
            time: context.state.time,
          },
        }
      },
    }

    function TrajectoryImage(props) {
      const attachment = props.attachment
      const loadImage = props.loadImage
      const [url, setUrl] = useState(() => {
        if (!attachment || !loadImage || typeof loadImage.peek !== 'function') return null
        try {
          return loadImage.peek(attachment) || null
        } catch (error) {
          return null
        }
      })
      const [failed, setFailed] = useState(false)
      useEffect(() => {
        if (url) return undefined
        if (!loadImage || !attachment) {
          setFailed(true)
          return undefined
        }
        let alive = true
        Promise.resolve()
          .then(() => loadImage(attachment))
          .then((value) => {
            if (!alive) return
            if (value) setUrl(String(value))
            else setFailed(true)
          })
          .catch(() => {
            if (alive) setFailed(true)
          })
        return () => {
          alive = false
        }
      }, [attachment, loadImage, url])
      const label = (attachment && attachment.name) || 'Image'
      if (url) {
        return h('a', {
          className: 'ltd-answer-image',
          href: url,
          target: '_blank',
          rel: 'noopener noreferrer',
        }, h('img', {
          src: url,
          alt: label,
          loading: 'lazy',
        }))
      }
      return h('div', { className: 'ltd-answer-image is-pending' },
        failed ? 'Image indisponible' : 'Chargement de l’image…')
    }


    const TOILE_BRAIN_OUTLINE = [
      'M 360 20 C 338 6 304 8 282 24 C 258 10 226 14 206 34 C 176 28 146 46 136 74 C 102 84 84 116 90 148 C 72 170 82 192 110 198 C 126 208 154 208 174 200 C 196 208 226 206 246 198 C 272 204 312 202 360 194',
      'M 360 20 C 382 6 416 8 438 24 C 462 10 494 14 514 34 C 544 28 574 46 584 74 C 618 84 636 116 630 148 C 648 170 638 192 610 198 C 594 208 566 208 546 200 C 524 208 494 206 474 198 C 448 204 408 202 360 194',
      'M 360 20 C 350 70 350 150 360 194',
    ]
    const TOILE_BRAIN_FOLDS = [
      'M 196 52 C 216 38 238 50 254 38', 'M 152 86 C 176 70 200 90 224 76', 'M 122 124 C 148 108 172 128 198 114',
      'M 118 166 C 144 150 168 168 194 154', 'M 176 190 C 196 176 220 190 240 180', 'M 240 200 C 254 188 274 198 292 190',
      'M 196 52 C 194 66 204 76 216 80', 'M 152 86 C 150 100 160 110 174 114',
      'M 524 52 C 504 38 482 50 466 38', 'M 568 86 C 544 70 520 90 496 76', 'M 598 124 C 572 108 548 128 522 114',
      'M 602 166 C 576 150 552 168 526 154', 'M 544 190 C 524 176 500 190 480 180', 'M 480 200 C 466 188 446 198 428 190',
      'M 524 52 C 526 66 516 76 504 80', 'M 568 86 C 570 100 560 110 546 114',
    ]
    const TOILE_SYN_POINTS = [[250,80],[310,58],[370,75],[440,52],[510,80],[240,140],[300,165],[375,180],[455,165],[530,140]]
    const TOILE_SYN_LINES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[8,9],[9,4],[1,6],[2,7]]
    const TOILE_POSITIONS = [[17,83],[13,50],[28,18],[72,18],[87,50],[83,83]]
    const TOILE_SOURCE_SLOTS_WIDE = [[43,7],[57,7],[47,90],[5,66],[95,66]]
    const TOILE_SOURCE_SLOTS_COMPACT = [[50,3],[50,97],[8,66],[92,66]]
    const TOILE_TLDS = new Set(['com','org','net','io','ai','dev','app','fr','be','co','uk','de','nl','es','it','ca','edu','gov','info','me','xyz','tv','ch','eu','us','gg','gl','so','sh'])
    function selectHindsightGraphPanel(panelId) {
      try {
        if (layoutServiceForGraph && typeof layoutServiceForGraph.selectPanel === 'function') {
          layoutServiceForGraph.selectPanel(panelId || GRAPH_PANEL_ID)
        }
      } catch (_) {}
    }

    function extractToileSources(steps) {
      const found = new Map()
      const add = (host, url, stepNumber, priority) => {
        const clean = String(host || '').toLowerCase().replace(/^www\./, '')
        if (!clean || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(clean)) return
        if (/^(localhost|127\.|0\.0\.0\.0)/.test(clean)) return
        let entry = found.get(clean)
        if (!entry) {
          entry = { id: 'src-' + found.size, host: clean, url: url || ('https://' + clean), steps: new Set(), priority: priority || 0 }
          found.set(clean, entry)
        }
        entry.steps.add(stepNumber)
        if (priority > entry.priority && url) { entry.url = url; entry.priority = priority }
      }
      const addUrls = (text, stepNumber, priority) => {
        if (!text) return
        const re = /https?:\/\/[^\s<>"')\]]+/g
        let match
        let count = 0
        while ((match = re.exec(String(text))) && count < 4) {
          const raw = match[0].replace(/[.,;:]+$/, '')
          try {
            const parsed = new URL(raw)
            add(parsed.hostname, parsed.href, stepNumber, priority)
            count += 1
          } catch (_) {}
        }
      }
      const addHostLike = (value, stepNumber, priority) => {
        const text = String(value || '').trim()
        const match = text.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/|$)/i)
        if (!match) return
        const host = match[1]
        const tld = host.split('.').pop().toLowerCase()
        if (!TOILE_TLDS.has(tld)) return
        const first = text.split(/\s/)[0]
        add(host, /^https?:\/\//i.test(first) ? first : 'https://' + first, stepNumber, priority)
      }
      for (const step of steps) {
        for (const tool of (step.tools || [])) {
          addUrls(tool.args, step.number, 5)
          addHostLike(tool.subject, step.number, 5)
        }
        addUrls(step.reasoningSummary, step.number, 4)
        addUrls(step.responseSummary, step.number, 4)
        addUrls(step.reasoningFull, step.number, 2)
        addUrls(step.responseFull, step.number, 2)
        addUrls(step.text, step.number, 1)
        addHostLike(step.reasoningSummary, step.number, 3)
        addHostLike(step.responseSummary, step.number, 3)
        addHostLike(step.text, step.number, 1)
      }
      return Array.from(found.values())
        .map((entry) => ({ id: entry.id, host: entry.host, url: entry.url, steps: Array.from(entry.steps).sort((a, b) => a - b), priority: entry.priority }))
        .sort((a, b) => (b.steps.length - a.steps.length) || (b.priority - a.priority) || a.host.localeCompare(b.host))
        .slice(0, 5)
        .map((entry) => ({ id: entry.id, host: entry.host, url: entry.url, steps: entry.steps }))
    }

    function toileCardOf(step, pickedStep, hoveredStepNumber) {
      const kind = stepTaskKind(step)
      const task = taskTitle(kind)
      const active = step.running || step.status === 'active'
      const failed = step.status === 'failed'
      const reasoning = step.reasoningSummary || ''
      const response = step.responseSummary || ''
      const action = step.text || ''
      const visible = step.assistantText || ''
      const cleanResponse = cleanToileCardText(response)
      const cleanVisible = cleanToileCardText(visible)
      const cleanAction = cleanToileCardText(action)
      const cleanReasoning = cleanToileCardText(reasoning)
      const cleanTask = cleanToileCardText(task)
      const title = cleanResponse || cleanVisible || cleanAction || cleanReasoning || cleanTask
      let sub = ''
      if (!cleanResponse) {
        if (title === cleanVisible) {
          if (cleanAction && cleanAction !== title) sub = cleanAction
        } else if (title === cleanAction) {
          if (cleanVisible && cleanVisible !== title) sub = cleanVisible
        }
      }
      const statusWord = active ? tr('en cours') : failed ? tr('échec') : tr('terminé')
      return {
        number: step.number,
        kind,
        task,
        title: shortValue(title, 280),
        sub: shortValue(sub, 220),
        active,
        failed,
        picked: pickedStep != null && pickedStep === step.number,
        hovered: hoveredStepNumber != null && hoveredStepNumber === step.number,
        info: {
          label: action || task,
          subject: 'Étape ' + step.number + ' · ' + statusWord,
          name: task,
          args: [step.detail, reasoning, response].filter(Boolean).join(' · '),
        },
        tools: (step.tools || []).map((tool, index) => ({
          key: tool.callId != null ? String(tool.callId) : ('tool-' + index),
          kind: toolKind(tool.name),
          glyph: toolGlyph(tool.name),
          label: toolLabel(tool.name, tool.args),
          subject: tool.subject || '',
          status: tool.status,
          duration: formatDuration(tool.durationMs),
          error: tool.error || '',
        })),
      }
    }

    function buildToileLinks(cards, sources) {
      const links = []
      for (let i = 0; i < cards.length - 1; i += 1) {
        links.push({ a: 'step-' + cards[i].number, b: 'step-' + cards[i + 1].number, kind: 'sequence' })
      }
      for (const card of cards) links.push({ a: 'brain', b: 'step-' + card.number, kind: 'brain', dot: true })
      for (const source of sources) {
        for (const number of source.steps) {
          if (cards.some((card) => card.number === number)) links.push({ a: 'step-' + number, b: source.id, kind: 'source' })
        }
      }
      return links
    }

    function ToileStage(props) {
      const { cards, sources, links, signature, brainLabel, brainSub, wideDefault, onCardEnter, onCardLeave, onCardFocus, onCardBlur, onCardClick, onBrainClick, memory } = props
      const stageRef = useRef(null)
      const svgRef = useRef(null)
      const [wide, setWide] = useState(!!wideDefault)
      const [narrow, setNarrow] = useState(false)
      const [small, setSmall] = useState(false)
      const [brainHover, setBrainHover] = useState(false)
      const [brainPinned, setBrainPinned] = useState(false)
      const [memoryPick, setMemoryPick] = useState(null)
      const [memoryStep, setMemoryStep] = useState(null)
      const shownSources = sources.slice(0, wide ? 5 : 4)
      const sourceSlots = wide ? TOILE_SOURCE_SLOTS_WIDE : TOILE_SOURCE_SLOTS_COMPACT

      useEffect(() => {
        const stage = stageRef.current
        const svg = svgRef.current
        if (!stage || !svg) return
        const NS = 'http://www.w3.org/2000/svg'
        const create = (name, attrs) => {
          const node = document.createElementNS(NS, name)
          if (attrs) for (const key of Object.keys(attrs)) node.setAttribute(key, attrs[key])
          return node
        }
        const centerOf = (id) => {
          if (id === 'brain') return { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }
          const node = stage.querySelector('[data-toile-id="' + id + '"]')
          if (!node) return null
          const rect = node.getBoundingClientRect()
          const box = stage.getBoundingClientRect()
          return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 }
        }
        const draw = () => {
          const width = stage.clientWidth
          const height = stage.clientHeight
          svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
          svg.innerHTML = ''
          const styles = {
            sequence: { stroke: '#5b6b82', width: 1.1, opacity: 0.42, bend: 0.035, dash: '', dot: false, dotColor: '#bae6fd', dur: '4.6s' },
            brain: { stroke: '#60a5fa', width: 1.05, opacity: 0.28, bend: 0.02, dash: '', dot: true, dotColor: '#93c5fd', dur: '5.2s' },
            source: { stroke: '#64748b', width: 1, opacity: 0.3, bend: 0.04, dash: '', dot: false, dotColor: '#94a3b8', dur: '4.6s' },
          }
          const group = create('g')
          links.forEach((link, index) => {
            const style = styles[link.kind] || styles.sequence
            const a = centerOf(link.a)
            const b = centerOf(link.b)
            if (!a || !b) return
            const dx = b.x - a.x
            const dy = b.y - a.y
            const mx = (a.x + b.x) / 2 - dy * style.bend
            const my = (a.y + b.y) / 2 + dx * style.bend
            const d = 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' Q ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1)
            const path = create('path', {
              d, fill: 'none', stroke: style.stroke, 'stroke-width': style.width,
              opacity: style.opacity, 'stroke-linecap': 'round',
            })
            if (style.dash) path.setAttribute('stroke-dasharray', style.dash)
            group.appendChild(path)
            if (style.dot) {
              const dot = create('circle', { r: 2.1, fill: style.dotColor })
              const motion = create('animateMotion', {
                path: d, dur: style.dur, repeatCount: 'indefinite',
                begin: '-' + ((index * 0.7) % 4).toFixed(2) + 's',
              })
              dot.appendChild(motion)
              group.appendChild(dot)
            }
          })
          svg.appendChild(group)
        }
        const update = () => {
          const width = stage.clientWidth
          const next = width >= 1000
          const nextNarrow = width < 480
          const nextSmall = width < 660 && width >= 480
          setWide((previous) => (previous === next ? previous : next))
          setNarrow((previous) => (previous === nextNarrow ? previous : nextNarrow))
          setSmall((previous) => (previous === nextSmall ? previous : nextSmall))
          draw()
        }
        if (typeof ResizeObserver === 'undefined') {
          update()
          window.addEventListener('resize', update)
          return () => window.removeEventListener('resize', update)
        }
        const observer = new ResizeObserver(update)
        observer.observe(stage)
        update()
        return () => observer.disconnect()
      }, [signature, wide, narrow, small])

      const cardHalf = wide ? 130 : (small ? 85 : 95)
      const clampLeft = (x) => x < 50
        ? 'max(' + (cardHalf + 8) + 'px, ' + x + '%)'
        : 'min(calc(100% - ' + (cardHalf + 8) + 'px), ' + x + '%)'
      const sourceLeft = (x) => x < 50
        ? 'max(74px, ' + x + '%)'
        : 'min(calc(100% - 74px), ' + x + '%)'
      const memoryData = memory || {}
      const memoryInjected = Array.isArray(memoryData.injected) ? memoryData.injected : []
      const memoryCalled = Array.isArray(memoryData.called) ? memoryData.called : []
      const memoryGraphNodes = Array.isArray(memoryData.graph) ? memoryData.graph : []
      const memoryOpen = brainHover || brainPinned
      const selectedMemory = memoryPick
        ? (memoryPick.kind === 'injected'
          ? memoryInjected[memoryPick.index]
          : memoryPick.kind === 'called'
            ? memoryCalled[memoryPick.index]
            : memoryGraphNodes[memoryPick.index])
        : null
      const selectedCard = memoryPick && memoryPick.kind === 'called' && selectedMemory
        ? cards.find((card) => card.number === selectedMemory.step)
        : null
      const pickMemory = (kind, index, step) => {
        setMemoryPick({ kind, index })
        setMemoryStep(kind === 'called' && step != null ? step : null)
      }
      const memoryRow = (kind, index, text, sub, step) => h('button', {
        type: 'button',
        key: kind + '-' + index,
        className: 'ltd-toile-br-row' + (memoryPick && memoryPick.kind === kind && memoryPick.index === index ? ' is-selected' : ''),
        title: text,
        onMouseEnter: () => pickMemory(kind, index, step),
        onClick: (event) => { event.stopPropagation(); setBrainPinned(true); pickMemory(kind, index, step) },
      }, h('span', { className: 'ltd-toile-br-rowtext' }, text), sub ? h('span', { className: 'ltd-toile-br-sub' }, sub) : null)
      const memoryRadio = memoryOpen ? h('div', { className: 'ltd-toile-brain-radio', role: 'group', 'aria-label': 'Mémoire du tour' },
        h('div', { className: 'ltd-toile-br-head' },
          h('span', { className: 'ltd-toile-br-title' }, tr('Mémoire du tour')),
          h('span', { className: 'ltd-toile-br-counts' }, memoryInjected.length + ' injecté' + (memoryInjected.length > 1 ? 's' : '')
            + ' · ' + memoryCalled.length + ' appelé' + (memoryCalled.length > 1 ? 's' : '')
            + (memoryData.hindsight ? ' · ' + memoryGraphNodes.length + ' graphe' : '')),
          h('span', { className: 'ltd-toile-br-inject' }, memoryData.injectionLabel || '')),
        h('div', { className: 'ltd-toile-br-cols' },
          h('div', { className: 'ltd-toile-br-col' },
            h('div', { className: 'ltd-toile-br-kicker' }, tr('Injecté') + ' (' + memoryInjected.length + ')'),
            memoryInjected.length
              ? h('div', { className: 'ltd-toile-br-list' }, memoryInjected.map((text, index) => memoryRow('injected', index, text)))
              : h('div', { className: 'ltd-toile-br-empty' }, tr('Aucun souvenir injecté'))),
          h('div', { className: 'ltd-toile-br-col' },
            h('div', { className: 'ltd-toile-br-kicker' }, tr('Appelé') + ' (' + memoryCalled.length + ')'),
            memoryCalled.length
              ? h('div', { className: 'ltd-toile-br-list is-short' }, memoryCalled.map((item, index) => memoryRow('called', index, item.label, 'Étape ' + item.step + (item.subject ? ' · ' + item.subject : ''), item.step)))
              : h('div', { className: 'ltd-toile-br-empty' }, tr('Aucun appel mémoire')),
            memoryData.hindsight ? h('div', { className: 'ltd-toile-br-kicker is-second' }, tr('Graphe') + ' (' + memoryGraphNodes.length + ')') : null,
            memoryData.hindsight ? (memoryGraphNodes.length
              ? h('div', { className: 'ltd-toile-br-list' }, memoryGraphNodes.map((item, index) => memoryRow('graph', index, item.text, item.entities && item.entities.length ? item.entities.join(' · ') : null)))
              : h('div', { className: 'ltd-toile-br-empty' }, tr('Aucun nœud dans le graphe'))) : null)),
        h('div', { className: 'ltd-toile-br-detail' },
          selectedMemory
            ? h('div', { className: 'ltd-toile-br-detailtext' },
              memoryPick.kind === 'called'
                ? h('div', null, h('b', null, selectedMemory.label), h('span', { className: 'ltd-toile-br-sub' }, 'Étape ' + selectedMemory.step + (selectedMemory.subject ? ' · ' + selectedMemory.subject : '')), h('span', { className: 'ltd-toile-br-sub' }, selectedMemory.name))
                : h('div', null, memoryPick.kind === 'graph' ? (selectedMemory.fullText || selectedMemory.text) : selectedMemory))
            : h('div', { className: 'ltd-toile-br-hint' }, tr('Survolez un élément pour voir son contenu.')),
          memoryPick && memoryPick.kind === 'called' && selectedCard
            ? h('button', { type: 'button', className: 'ltd-toile-br-act', onClick: (event) => { event.stopPropagation(); onCardClick(selectedCard, event) } }, tr('Voir l’étape'))
            : null,
          memoryPick && memoryPick.kind === 'graph' && memoryData.hindsight
            ? h('button', { type: 'button', className: 'ltd-toile-br-act', onClick: (event) => { event.stopPropagation(); selectHindsightGraphPanel(memoryData.hindsightPanelId) } }, tr('Voir dans le graphe'))
            : null)) : null
      const brainTag = onBrainClick ? 'button' : 'div'
      const brainProps = {
        className: 'ltd-toile-brain-btn',
        'aria-label': 'Mémoire du tour' + (onBrainClick ? ' — agrandir la toile' : ''),
      }
      if (onBrainClick) {
        brainProps.type = 'button'
        brainProps.onClick = onBrainClick
        brainProps.title = 'Agrandir la toile'
      }

      return h('div', {
        className: 'ltd-toile-stage' + (wide ? ' is-wide' : '') + (narrow ? ' is-narrow' : '') + (small ? ' is-small' : '') + (memoryOpen ? ' is-memory' : ''),
        ref: stageRef,
        role: 'group',
        'aria-label': 'Toile de recherche : cerveau, étapes et sources',
      },
        h('div', { className: 'ltd-toile-glow', 'aria-hidden': true }),
        h('svg', { ref: svgRef, className: 'ltd-toile-links', 'aria-hidden': true }),
        h('div', {
          className: 'ltd-toile-brain-wrap' + (memoryOpen ? ' is-memory' : ''),
          onMouseEnter: () => setBrainHover(true),
          onMouseLeave: () => setBrainHover(false),
          onFocus: () => setBrainHover(true),
          onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setBrainHover(false) },
        },
        h(brainTag, brainProps,
          h('svg', { className: 'ltd-toile-brain', viewBox: '0 0 720 212', style: memoryOpen ? { width: (wide ? 720 : (small ? 400 : 460)) + 'px' } : undefined, 'aria-hidden': true },
            h('g', { className: 'ltd-toile-brain-outline' }, TOILE_BRAIN_OUTLINE.map((d, index) => h('path', { key: 'bo-' + index, d }))),
            h('g', { className: 'ltd-toile-brain-folds' }, TOILE_BRAIN_FOLDS.map((d, index) => h('path', { key: 'bf-' + index, d }))),
            h('g', { className: 'ltd-toile-synlines' }, TOILE_SYN_LINES.map((line, index) => h('path', {
              key: 'sl-' + index,
              d: 'M ' + TOILE_SYN_POINTS[line[0]][0] + ' ' + TOILE_SYN_POINTS[line[0]][1] + ' L ' + TOILE_SYN_POINTS[line[1]][0] + ' ' + TOILE_SYN_POINTS[line[1]][1],
            }))),
            h('g', { className: 'ltd-toile-syn' }, TOILE_SYN_POINTS.map((point, index) => h('circle', {
              key: 'sp-' + index, cx: point[0], cy: point[1], r: 3,
              style: { animationDelay: ((index * 0.27) % 2.4) + 's' },
            }))),
            h('g', { className: 'ltd-toile-sparks' },
              h('circle', { className: 'ltd-toile-spark', r: 2.2 }, h('animateMotion', { path: 'M 250 80 L 310 58 L 370 75 L 440 52', dur: '4.2s', repeatCount: 'indefinite' })),
              h('circle', { className: 'ltd-toile-spark', r: 2 }, h('animateMotion', { path: 'M 530 140 L 455 165 L 375 180 L 300 165', dur: '5.6s', begin: '1.4s', repeatCount: 'indefinite' })))),
          h('span', { className: 'ltd-toile-brain-tag' },
            h('span', { className: 'ltd-toile-brain-k' }, h('i', { className: 'ltd-toile-brain-dot', 'aria-hidden': true }), brainLabel),
            h('span', { className: 'ltd-toile-brain-s' }, brainSub))),
        memoryRadio),
        narrow ? null : cards.map((card, cardIndex) => {
          const kindNode = h('span', { key: 'kind', className: 'ltd-toile-kind' },
            h('i', { className: 'ltd-toile-status' + (card.active ? ' is-active' : '') + (card.failed ? ' is-failed' : ''), 'aria-hidden': true }),
            'ÉTAPE ' + card.number + ' · ' + card.task)
          const iconNode = h('span', { key: 'icon', className: 'ltd-toile-icon', 'aria-hidden': true }, taskIcon(card.kind))
          const titleNode = h('span', { key: 'title', className: 'ltd-toile-title' }, card.title)
          const subNode = card.sub ? h('span', { key: 'sub', className: 'ltd-toile-sub' }, card.sub) : null
          const toolList = card.tools || []
          const maxTools = wide ? 3 : 2
          const shownTools = toolList.slice(0, maxTools)
          const toolsNode = toolList.length ? h('span', { key: 'tools', className: 'ltd-toile-subcards' },
            shownTools.map((tool, toolIndex) => h('span', {
              key: tool.key,
              className: 'ltd-toile-subcard ltd-kind-' + tool.kind + (tool.status === 'active' ? ' is-active' : tool.status === 'failed' ? ' is-failed' : ''),
              title: [tool.label, tool.subject, tool.error].filter(Boolean).join(' · '),
              style: { '--ltd-toile-t': toolIndex },
            },
              h('i', { className: 'ltd-toile-sub-ico', 'aria-hidden': true }, tool.glyph),
              h('span', { className: 'ltd-toile-sub-label' }, tool.label + (tool.subject ? ' · ' + tool.subject : '')),
              h('span', { className: 'ltd-toile-sub-state', 'aria-hidden': true },
                (tool.status === 'active' ? '…' : tool.status === 'failed' ? '✗' : '✓') + (wide && tool.duration ? ' ' + tool.duration : '')))),
            toolList.length > maxTools ? h('span', { key: 'more', className: 'ltd-toile-sub-more' }, '+' + (toolList.length - maxTools)) : null) : null
          const compactRow = h('span', { key: 'row', className: 'ltd-toile-cardrow' }, iconNode, h('span', { key: 'body', className: 'ltd-toile-cardbody' }, titleNode, subNode))
          const wideRow = h('span', { key: 'row', className: 'ltd-toile-cardrow' }, iconNode, h('span', { key: 'body', className: 'ltd-toile-cardbody' }, kindNode, titleNode, subNode))
          const compactChildren = [kindNode, compactRow, toolsNode]
          const wideChildren = [wideRow, toolsNode]
          return h('button', {
            key: 'card-' + card.number,
            type: 'button',
            className: 'ltd-toile-card ltd-kind-' + card.kind + (card.picked ? ' is-picked' : '') + (card.hovered ? ' is-hovered' : '') + (memoryStep === card.number ? ' is-hovered' : '') + (card.active ? ' is-active' : '') + (card.failed ? ' is-failed' : ''),
            'data-toile-id': 'step-' + card.number,
            style: { left: clampLeft(card.pos[0]), top: card.pos[1] + '%', '--ltd-toile-i': cardIndex },
            'aria-label': 'Étape ' + card.number + ' · ' + card.task + ' · ' + card.title,
            onMouseEnter: (event) => onCardEnter(card, event),
            onMouseLeave: (event) => onCardLeave(card, event),
            onFocus: (event) => onCardFocus(card, event),
            onBlur: (event) => onCardBlur(card, event),
            onClick: (event) => { event.preventDefault(); onCardClick(card, event) },
          }, wide ? wideChildren : compactChildren)
        }),
        narrow ? null : shownSources.map((source, index) => {
          const slot = sourceSlots[index] || TOILE_SOURCE_SLOTS_COMPACT[index] || [50, 94]
          return h('a', {
            key: source.id,
            className: 'ltd-toile-source',
            'data-toile-id': source.id,
            href: source.url,
            target: '_blank',
            rel: 'noreferrer',
            title: source.url,
            style: { left: sourceLeft(slot[0]), top: slot[1] + '%', '--ltd-toile-src-i': index },
          },
            h('i', { className: 'ltd-toile-source-dot', 'aria-hidden': true }),
            source.host)
        }),
        narrow ? h('div', { className: 'ltd-toile-narrow-hint' },
          onBrainClick ? 'Cliquez sur le cerveau pour ouvrir la toile en grand' : 'Agrandissez la fenêtre pour voir la toile') : null,
        (!narrow && cards.length === 0) ? h('div', { className: 'ltd-toile-empty' },
          'Aucune étape dans ce tour — les étapes de la recherche apparaissent ici.') : null)
    }

    function LiveTrajectoryDock(props) {
      const snapshot = props.useTrajectory ? props.useTrajectory((state) => state) : null
      const running = props.useSession ? props.useSession((state) => state.running) : false
      const sessionId = props.sessionId
      const sillage = useSillageConfig()
      const memorySource = sillage.memorySource
      const memoryEnabled = memorySource !== 'none'
      const hindsightEnabled = memoryEnabled && sillage.hindsightGraph !== false && (memorySource === 'auto' || memorySource === 'hindsight')
      const baseKey = 'dsh.sillage.' + String(sessionId || 'session')
      const [lang, setLang] = useState(() => {
        try {
          return typeof localStorage !== 'undefined' && localStorage.getItem(baseKey + '.lang') === '1' ? 'en' : 'fr'
        } catch (error) {
          return 'fr'
        }
      })
      useEffect(() => subscribeUiLanguage((value) => setLang(value)), [])
      uiLanguage = lang
      const dockRef = useRef(null)
      const [open, setOpen] = useState(() => readPref(baseKey + '.open.keep', true))
      const [replayIndex, setReplayIndex] = useState(null)
      const [replaySpeed, setReplaySpeed] = useState(1)
      const [hovered, setHovered] = useState(null)
      const [follow, setFollow] = useState(() => readPref(baseKey + '.follow', true))
      const [errorsOnly, setErrorsOnly] = useState(() => readPref(baseKey + '.errors', false))
      const [hideDone, setHideDone] = useState(() => readPref(baseKey + '.hidedone', false))
      const [pickedStep, setPickedStep] = useState(null)
      const [hoveredStepNumber, setHoveredStepNumber] = useState(null)
      const [toileOpen, setToileOpen] = useState(false)

      const [zoomStepNumber, setZoomStepNumber] = useState(null)
      const [zoomAnchor, setZoomAnchor] = useState(null)
      const zoomCloseTimer = useRef(0)
      const clearZoomTimer = () => {
        if (zoomCloseTimer.current) {
          clearTimeout(zoomCloseTimer.current)
          zoomCloseTimer.current = 0
        }
      }
      const scheduleZoomClose = () => {
        clearZoomTimer()
        zoomCloseTimer.current = setTimeout(() => { setZoomStepNumber(null) }, 260)
      }
      const openZoomFromElement = (number, element) => {
        clearZoomTimer()
        setZoomStepNumber(number)
        const anchor = element && element.querySelector
          ? element.querySelector('.ltd-toile-icon')
          : null
        const target = anchor || element
        if (target) {
          const targetRect = target.getBoundingClientRect()
          const viewportWidth = window.innerWidth || 1200
          const viewportHeight = window.innerHeight || 900
          const popWidth = Math.min(450, Math.max(240, viewportWidth - 24))
          const popHeight = Math.min(520, viewportHeight * 0.74)
          const margin = 14
          const centerX = targetRect.left + targetRect.width / 2
          const centerY = targetRect.top + targetRect.height / 2
          const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
          setZoomAnchor({
            x: clamp(centerX, popWidth / 2 + margin, viewportWidth - popWidth / 2 - margin),
            y: clamp(centerY, popHeight / 2 + margin, viewportHeight - popHeight / 2 - margin),
          })
        }
      }
      const [reasoningTranslations, setReasoningTranslations] = useState({})
      const reasoningTranslationNonce = useRef(0)
      const reasoningTranslationPending = useRef(new Set())
      useEffect(() => {
        reasoningTranslationNonce.current += 1
        reasoningTranslationPending.current.clear()
        setReasoningTranslations({})
      }, [lang])
      const schema = useMemo(() => buildSchema(snapshot, running), [snapshot, running, lang])
      // Quand le tour courant n’a aucune étape (ex. réponse « ok »), la Toile
      // reprend les étapes du dernier tour précédent qui en a.
      const fallbackSchema = useMemo(() => {
        if (!schema || !snapshot || !Array.isArray(snapshot.eventNodes) || schema.turn == null) return null
        const nodes = snapshot.eventNodes
        const currentTurn = schema.turn
        const turns = [...new Set(nodes
          .filter((n) => n && n.kind === 'assistant' && typeof n.turn === 'number' && n.turn < currentTurn)
          .map((n) => n.turn))].sort((a, b) => b - a)
        for (const turn of turns.slice(0, 4)) {
          const eventNodes = nodes.filter((n) => n && n.turn === turn)
          if (!eventNodes.length) continue
          const previous = buildSchema({ eventNodes, partial: null, runningCalls: [] }, false)
          if (previous && Array.isArray(previous.steps) && previous.steps.length) return previous
        }
        return null
      }, [snapshot, schema])
      useEffect(() => { setPickedStep(null); setHoveredStepNumber(null); setZoomStepNumber(null); clearZoomTimer() }, [schema && schema.turn])
      useEffect(() => {
        if (!toileOpen) return
        const onKeyDown = (event) => { if (event.key === 'Escape') setToileOpen(false) }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [toileOpen])
      const ownMemory = !!(schema && Array.isArray(schema.memoryContexts)
        && schema.memoryContexts.some((text) => !/No Hindsight pages yet/i.test(String(text || ''))))
      const [sessionMemory, setSessionMemory] = useState(() => {
        // Afficher tout de suite la dernière mémoire connue de cette session,
        // puis la rafraîchir en arrière-plan.
        if (hindsightEnabled && memoryEnabled && !ownMemory && sessionId) {
          const cached = readPref(baseKey + '.memcache', null)
          if (cached && typeof cached.text === 'string' && cached.text) return cached
        }
        return null
      })
      const [sessionMemoryPending, setSessionMemoryPending] = useState(() => {
        if (!hindsightEnabled || !memoryEnabled || ownMemory || !sessionId) return false
        const cached = readPref(baseKey + '.memcache', null)
        return !(cached && typeof cached.text === 'string' && cached.text)
      })
      useEffect(() => {
        if (!hindsightEnabled || !memoryEnabled || ownMemory || !sessionId) { setSessionMemory(null); setSessionMemoryPending(false); return undefined }
        let cancelled = false
        const controller = new AbortController()
        if (!sessionMemory) setSessionMemoryPending(true)
        const load = async () => {
          try {
            const response = await fetch('api/graphe-hindsight/session-memory?sessionId=' + encodeURIComponent(sessionId), { signal: controller.signal })
            if (!response.ok) { if (!cancelled) setSessionMemoryPending(false); return }
            const data = await response.json()
            if (!cancelled) {
              if (data && data.found && typeof data.text === 'string' && data.text) {
                const next = { text: data.text, turn: data.turn != null ? data.turn : null }
                setSessionMemory(next)
                writePref(baseKey + '.memcache', next)
              } else {
                setSessionMemory(null)
                writePref(baseKey + '.memcache', null)
              }
              setSessionMemoryPending(false)
            }
          } catch (error) {
            if (!cancelled && !(error && error.name === 'AbortError')) setSessionMemoryPending(false)
          }
        }
        load()
        return () => { cancelled = true; controller.abort() }
      }, [ownMemory, sessionId, hindsightEnabled, memoryEnabled])
      const allSteps = schema ? schema.steps : []
      const pendingQuestion = schema ? pendingQuestionOf(allSteps) : null
      const replaying = replayIndex != null
      const replaySteps = replaying ? allSteps.slice(0, replayIndex) : allSteps
      let filteredSteps = replaySteps
      if (errorsOnly) filteredSteps = filteredSteps.filter((step) => step.status === 'failed')
      else if (hideDone) filteredSteps = filteredSteps.filter((step) => step.status !== 'done')
      const baseSteps = filteredSteps
      const WINDOW_SIZE = 12
      const visibleSteps = follow ? baseSteps.slice(-WINDOW_SIZE) : baseSteps
      const skippedCount = Math.max(0, baseSteps.length - visibleSteps.length)
      const fallbackActive = !replaying && allSteps.length === 0 && !!fallbackSchema && fallbackSchema.steps.length > 0
      const toileAllSteps = fallbackActive ? fallbackSchema.steps : allSteps
      useEffect(() => {
        if (replayIndex == null) return
        if (replayIndex >= allSteps.length) {
          setReplayIndex(null)
          return
        }
        const delay = Math.max(140, Math.round(850 / replaySpeed))
        const timer = setTimeout(() => {
          setReplayIndex((current) => current == null ? null : Math.min(current + 1, allSteps.length))
        }, delay)
        return () => clearTimeout(timer)
      }, [replayIndex, allSteps.length, replaySpeed])
      useEffect(() => {
        if (schema && errorsOnly && !schema.stats.failed) {
          setErrorsOnly(false)
          writePref(baseKey + '.errors', false)
        }
      }, [schema, errorsOnly, baseKey])
      const memoryFacts = useMemo(() => {
        if (!schema || !memoryEnabled) return []
        const blocks = (Array.isArray(schema.memoryContexts) ? schema.memoryContexts : [])
          .filter((block) => !/No Hindsight pages yet/i.test(String(block || '')))
        if (blocks.length === 0 && sessionMemory && sessionMemory.text) blocks.push(sessionMemory.text)
        const facts = []
        for (const block of blocks) {
          for (const line of String(block || '').split('\n')) {
            const match = line.match(/^\s*[-*]\s+(.+)$/)
            if (match && match[1].trim()) facts.push(match[1].trim())
          }
        }
        return facts
      }, [schema, sessionMemory, memoryEnabled])
      const promptForGraph = useMemo(() => (schema && typeof schema.prompt === 'string' ? schema.prompt : ''), [schema])
      const memoryTextForGraph = useMemo(() => {
        if (memoryFacts.length > 0) return memoryFacts.join('\n')
        if (!schema || !Array.isArray(schema.memoryContexts)) return ''
        return schema.memoryContexts.join('\n').trim()
      }, [memoryFacts, schema])
      const [memoryGraph, setMemoryGraph] = useState(null)
      useEffect(() => {
        if (!hindsightEnabled || !memoryEnabled || !memoryTextForGraph) { setMemoryGraph(null); return undefined }
        // Afficher immédiatement le réseau à partir des souvenirs locaux ;
        // Hindsight ne fait qu'enrichir les étiquettes quand il répond.
        const immediateSouvenirs = buildMemorySouvenirs(memoryFacts, null, promptForGraph)
        setMemoryGraph(immediateSouvenirs.length
          ? { bank: '', souvenirs: immediateSouvenirs, matched: null }
          : null)
        let cancelled = false
        const controller = new AbortController()
        const run = async () => {
          let bank = ''
          let payload = null
          try {
            const banksResponse = await fetch('api/graphe-hindsight/banks', { signal: controller.signal })
            if (banksResponse.ok) {
              const banksPayload = await banksResponse.json()
              const bankMap = banksPayload && banksPayload.bankByPath && typeof banksPayload.bankByPath === 'object'
                ? banksPayload.bankByPath
                : {}
              const cwd = typeof props.cwd === 'string' ? props.cwd : ''
              let resolved = ''
              if (cwd) {
                let best = -1
                for (const [rawPath, targetBank] of Object.entries(bankMap)) {
                  if (typeof targetBank !== 'string' || targetBank === '') continue
                  const base = String(rawPath).replace(/\/+$/, '')
                  if (cwd === base || cwd.startsWith(base + '/')) {
                    if (base.length > best) { best = base.length; resolved = targetBank }
                  }
                }
              }
              if (!resolved && banksPayload && typeof banksPayload.defaultBank === 'string') {
                resolved = banksPayload.defaultBank
              }
              if (resolved) {
                bank = resolved
                try {
                  const realResponse = await fetch('api/graphe-hindsight/memory-entities', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ bank: resolved, facts: memoryFacts }),
                    signal: controller.signal,
                  })
                  if (realResponse.ok) payload = await realResponse.json()
                } catch (error) {
                  if (controller.signal.aborted || (error && error.name === 'AbortError')) return
                }
              }
            }
          } catch (error) {
            if (controller.signal.aborted || (error && error.name === 'AbortError')) return
          }
          if (cancelled) return
          // The memory map is built from the injected memories themselves; Hindsight
          // only enriches it with entity tags. It stays available without Hindsight.
          const souvenirs = buildMemorySouvenirs(memoryFacts, payload, promptForGraph)
          setMemoryGraph(souvenirs.length ? {
            bank,
            souvenirs,
            matched: payload && Number.isFinite(Number(payload.matched)) ? Number(payload.matched) : null,
          } : null)
        }
        run()
        return () => { cancelled = true; controller.abort() }
      }, [memoryTextForGraph, memoryFacts, promptForGraph, props.cwd, hindsightEnabled, memoryEnabled])
      if (!schema) {
        if (props.surface !== 'composer') return null
        const emptyPill = h('button', {
          type: 'button',
          className: 'ltd-toile-pill',
          onClick: () => setToileOpen(true),
          title: 'Ouvrir la toile de recherche',
          'aria-label': 'Ouvrir la toile de recherche',
          'aria-expanded': toileOpen,
        },
          h('span', { className: 'ltd-toile-pill-ico', 'aria-hidden': true }, taskIcon('memory')),
          h('span', { className: 'ltd-toile-pill-label' }, tr('Toile de recherche')),
          h('span', { className: 'ltd-toile-pill-meta' }, tr('en attente d’un tour')))
        const emptyLegend = h('div', { className: 'ltd-toile-legend', 'aria-hidden': true },
          h('span', null, h('i', { className: 'ltd-toile-lg-line' }), tr('chronologie')),
          h('span', null, h('i', { className: 'ltd-toile-lg-brain' }), tr('cerveau')),
          h('span', null, h('i', { className: 'ltd-toile-lg-src' }), tr('source')))
        const emptyToile = toileOpen ? h('div', {
          className: 'ltd-toile-overlay',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': 'Toile de recherche',
          onClick: (event) => { if (event.target === event.currentTarget) setToileOpen(false) },
        },
          h('div', { className: 'ltd-toile-modal' },
            h('button', {
              type: 'button',
              className: 'ltd-toile-close',
              onClick: () => setToileOpen(false),
              'aria-label': 'Fermer la toile',
              title: 'Fermer',
            }, '✕'),
            h('div', { className: 'ltd-toile-head is-overlay' },
              h('div', { className: 'ltd-toile-head-main' },
                h('div', { className: 'ltd-toile-kicker' }, tr('Trajectoire de l’agent')),
                h('h2', { className: 'ltd-toile-heading' }, tr('Toile de recherche')),
                h('p', { className: 'ltd-toile-desc' }, tr('Aucune étape pour l’instant : la Toile se remplit dès qu’un tour démarre.'))),
              h('div', { className: 'ltd-toile-head-side' }, emptyLegend)),
            h(ToileStage, {
              cards: [],
              sources: [],
              links: [],
              signature: '',
              brainLabel: tr('Mémoire du tour'),
              brainSub: tr('souvenirs reliés aux recherches'),
              wideDefault: true,
            }))) : null
        const emptyPortal = toileOpen
          ? (createPortal ? createPortal(emptyToile, document.body) : emptyToile)
          : null
        return React.createElement(React.Fragment, null, emptyPill, emptyPortal)
      }
      if (props.onlyTurn != null && schema.turn !== props.onlyTurn) return null
      const schemaMemoryBlocks = (Array.isArray(schema.memoryContexts) ? schema.memoryContexts : [])
        .filter((text) => !/No Hindsight pages yet/i.test(String(text || '')))
      const memoryBlocks = schemaMemoryBlocks.length
        ? schemaMemoryBlocks
        : (sessionMemory && sessionMemory.text ? [sessionMemory.text] : [])
      const memoryItemCount = memoryBlocks.reduce((total, text) => {
        const matches = String(text).match(/^\s*[-*]\s+/gm)
        return total + (matches ? matches.length : 0)
      }, 0) || memoryBlocks.length
      const memoryCountLabel = memoryItemCount + ' souvenir' + (memoryItemCount > 1 ? 's' : '')
        + ' injecté' + (memoryItemCount > 1 ? 's' : '')
      const cardHoverProps = (info) => ({
        onMouseEnter: () => setHovered(info),
        onMouseLeave: () => setHovered(null),
        onFocus: () => setHovered(info),
        onBlur: () => setHovered(null),
      })
      const memoryContextTurn = schema.memoryContextTurn != null
        ? schema.memoryContextTurn
        : (sessionMemory && sessionMemory.turn != null ? sessionMemory.turn : null)
      const toggleOpen = () => setOpen((value) => {
        const next = !value
        writePref(baseKey + '.open.keep', next)
        return next
      })
      const setLanguage = (value) => {
        const next = value === 'en' ? 'en' : 'fr'
        writePref(baseKey + '.lang', next === 'en')
        setLang(next)
        publishUiLanguage(next)
      }
      const jumpToStep = (number) => {
        const target = allSteps.find((step) => step.number === number)
        if (!target) return
        setPickedStep(number)
        if (replaying) setReplayIndex(null)
        if (errorsOnly) {
          setErrorsOnly(false)
          writePref(baseKey + '.errors', false)
        }
        if (hideDone && target.status === 'done') {
          setHideDone(false)
          writePref(baseKey + '.hidedone', false)
        }
      }
      const navigateStep = (delta) => {
        const list = visibleSteps.length ? visibleSteps : allSteps
        if (!list.length) return
        const current = pickedStep != null ? pickedStep : (list[list.length - 1] ? list[list.length - 1].number : null)
        let index = list.findIndex((step) => step.number === current)
        if (index < 0) index = list.length - 1
        const next = list[Math.max(0, Math.min(list.length - 1, index + delta))]
        if (next) setPickedStep(next.number)
      }
      const jumpToFailure = () => {
        const failed = allSteps.find((step) => step.status === 'failed')
        if (failed) jumpToStep(failed.number)
      }
      const toggleFollow = () => {
        setFollow((value) => {
          const next = !value
          writePref(baseKey + '.follow', next)
          return next
        })
      }
      const showAllAtCurrentView = () => {
        setFollow(false)
        writePref(baseKey + '.follow', false)
      }
      const goLatest = () => {
        if (replaying) setReplayIndex(null)
        setFollow(true)
        writePref(baseKey + '.follow', true)
      }
      const toggleErrorsOnly = () => {
        const next = !errorsOnly
        setErrorsOnly(next)
        writePref(baseKey + '.errors', next)
        if (next) {
          setHideDone(false)
          writePref(baseKey + '.hidedone', false)
          setFollow(false)
          writePref(baseKey + '.follow', false)
          setReplayIndex(null)
        }
      }
      const toggleHideDone = () => {
        const next = !hideDone
        setHideDone(next)
        writePref(baseKey + '.hidedone', next)
        if (next) {
          setErrorsOnly(false)
          writePref(baseKey + '.errors', false)
        }
      }
      const translateReflection = async (step, key) => {
        const sourceSummary = step.reasoningSummary || ''
        const sourceFull = step.reasoningFull || ''
        const current = reasoningTranslations[key]
        const valid = current && current.status === 'done'
          && current.sourceSummary === sourceSummary && current.sourceFull === sourceFull
        if (valid) {
          setReasoningTranslations((previous) => ({
            ...previous,
            [key]: { ...current, showing: current.showing === 'original' ? 'translated' : 'original' },
          }))
          return
        }
        if (reasoningTranslationPending.current.has(key)) return
        const remote = cotTranslationRemote
        if (!remote) {
          setReasoningTranslations((previous) => ({
            ...previous,
            [key]: { status: 'error', sourceSummary, sourceFull, error: 'Traduction indisponible' },
          }))
          return
        }
        reasoningTranslationPending.current.add(key)
        const nonce = reasoningTranslationNonce.current
        setReasoningTranslations((previous) => ({
          ...previous,
          [key]: { status: 'loading', sourceSummary, sourceFull, showing: 'translated' },
        }))
        try {
          const limitsResult = await remote.limits()
          if (!limitsResult || !limitsResult.ok) throw new Error('Traduction indisponible')
          const limits = limitsResult.value || {}
          const preferences = limits.preferences || {}
          const targetLanguage = preferences.targetLanguage && preferences.targetLanguage !== 'auto'
            ? preferences.targetLanguage
            : lang
          const provider = preferences.provider
          const maxChars = Number(limits.maxTextChars) || 4000
          const translateText = async (text) => {
            const result = await remote.translate({
              text: String(text || '').slice(0, maxChars),
              targetLanguage,
              provider,
              sessionId,
            })
            if (!result || !result.ok) throw new Error('Traduction échouée')
            return result.value
          }
          const summary = await translateText(sourceSummary)
          let full = summary
          if (sourceFull && sourceFull !== sourceSummary) full = await translateText(sourceFull)
          if (nonce !== reasoningTranslationNonce.current) return
          setReasoningTranslations((previous) => ({
            ...previous,
            [key]: { status: 'done', sourceSummary, sourceFull, summary, full, showing: 'translated' },
          }))
        } catch (error) {
          if (nonce !== reasoningTranslationNonce.current) return
          setReasoningTranslations((previous) => ({
            ...previous,
            [key]: {
              status: 'error',
              sourceSummary,
              sourceFull,
              error: error && error.message ? error.message : 'Traduction échouée',
            },
          }))
        } finally {
          reasoningTranslationPending.current.delete(key)
        }
      }
      const toggleReplay = () => {
        if (replaying) {
          setReplayIndex(null)
          return
        }
        if (!allSteps.length) return
        setOpen(true)
        writePref(baseKey + '.open.keep', true)
        setErrorsOnly(false)
        writePref(baseKey + '.errors', false)
        setHideDone(false)
        writePref(baseKey + '.hidedone', false)
        setFollow(true)
        writePref(baseKey + '.follow', true)
        setReplayIndex(0)
      }
      const meta = ['tour ' + schema.turn]
      meta.push(schema.steps.length + ' étape' + (schema.steps.length > 1 ? 's' : ''))
      if (schema.pending) meta.push('en attente du modèle')
      if (replaying) meta.push('rejeu ' + Math.min(replayIndex, allSteps.length) + '/' + allSteps.length)
      if (errorsOnly) meta.push('échecs seulement')
      else if (hideDone) meta.push('terminées masquées')
      if (!follow) meta.push('libre')
      const stateLabel = replaying ? 'rejeu' : pendingQuestion ? 'question' : schema.active ? 'en cours' : 'terminé'
      let toolStat = null
      if (schema.toolCount) {
        const parts = [schema.stats.done + '/' + schema.toolCount + ' outils OK']
        if (schema.stats.active > 0) parts.push(schema.stats.active + ' en cours')
        if (schema.stats.failed > 0) parts.push(schema.stats.failed + ' échec' + (schema.stats.failed > 1 ? 's' : ''))
        toolStat = parts.join(' · ')
      }
      const toolStatClass = schema.stats.failed > 0 ? ' is-bad' : schema.stats.active > 0 ? ' is-run' : ' is-ok'
      const showPrompt = !!schema.prompt
      // Utilisé par le zoom pour marquer la carte de réponse finale.
      const flowAnswerStep = !pendingQuestion && !schema.active
        ? allSteps.slice().reverse().find((step) => Array.isArray(step.responseContent) && step.responseContent.length)
        : null
      const renderZoomStep = (step, sourceAllSteps = allSteps) => {
        if (!step) return null
        const taskKind = stepTaskKind(step)
        const linkLive = step.running || step.status === 'active'
        const toolsLive = step.tools.some((tool) => tool.status === 'active')
        const stepLive = linkLive || toolsLive
        const stepCounter = sourceAllSteps.length > 1 ? step.number + '/' + sourceAllSteps.length : String(step.number)
        const isQuestion = step.tools.some((tool) => toolKind(tool.name) === 'question')
        const parallelCount = parallelToolCount(step.tools)
        const stepStatusWord = step.status === 'done' ? 'terminé' : step.status === 'failed' ? 'échec' : 'en cours'
        const stepHoverSubject = 'Étape ' + stepCounter + ' · ' + stepStatusWord
        const toolHoverLabels = step.tools.map((tool) => toolLabel(tool.name, tool.args)
          + (tool.subject ? ' ' + tool.subject : ''))
        const reflectionHoverInfo = {
          label: 'Réflexion',
          subject: stepHoverSubject,
          name: stepLive ? 'réflexion en cours' : 'raisonnement',
          args: step.reasoningFull || step.reasoningSummary || '',
        }
        const actionHoverInfo = {
          label: step.text || taskTitle(taskKind),
          subject: stepHoverSubject,
          name: taskTitle(taskKind) === tr(step.text) ? 'contenu' : taskTitle(taskKind),
          args: [step.detail, step.responseFull || step.responseSummary, step.errorSummary,
            toolHoverLabels.join(' · ')].filter(Boolean).join(' · '),
        }
        const hasActionCard = step.tools.length > 0 || !!step.responseSummary || !!step.errorSummary
          || (step.text !== 'Réflexion' && step.text !== 'Réflexion en cours…')
        const onlyReflection = !!step.reasoningSummary && !hasActionCard
        const reflectionKey = step.id || ('step-' + step.number)
        const reflectionTranslation = reasoningTranslations[reflectionKey]
        const reflectionTranslationValid = reflectionTranslation && reflectionTranslation.status === 'done'
          && reflectionTranslation.sourceSummary === step.reasoningSummary
          && reflectionTranslation.sourceFull === step.reasoningFull
        const reflectionTranslationShown = !!reflectionTranslationValid
          && reflectionTranslation.showing !== 'original'
        const displayedReflectionSummary = reflectionTranslationShown
          ? reflectionTranslation.summary
          : step.reasoningSummary
        const displayedReflectionFull = reflectionTranslationShown
          ? (reflectionTranslation.full || reflectionTranslation.summary)
          : step.reasoningFull
        let reflectionTranslationLabel = tr('Traduire')
        let reflectionTranslationDisabled = false
        if (reflectionTranslation && reflectionTranslation.status === 'loading') {
          reflectionTranslationLabel = tr('Traduction…')
          reflectionTranslationDisabled = true
        } else if (reflectionTranslation && reflectionTranslation.status === 'error') {
          reflectionTranslationLabel = tr('Réessayer')
        } else if (reflectionTranslationValid) {
          reflectionTranslationLabel = reflectionTranslation.showing === 'original'
            ? tr('Voir la traduction')
            : tr('Voir l’original')
        }
        const children = []
        if (step.reasoningSummary) {
          children.push(h('div', {
            key: 'zoom-reflection-' + step.number,
            className: 'ltd-card ltd-reflection-card'
              + (step.responseSummary ? ' ltd-reflection-wide' : '')
              + (onlyReflection ? ' ltd-node' : '')
              + (onlyReflection && step.running ? ' ltd-node-run' : '')
              + (onlyReflection && step.status === 'failed' ? ' ltd-node-failed' : '')
              + (onlyReflection && step.status === 'done' ? ' ltd-node-complete' : ''),
            ...cardHoverProps(reflectionHoverInfo),
          },
            h('div', { className: 'ltd-stephead' },
              h('span', {
                className: 'ltd-task-icon ltd-kind-reflection' + (stepLive ? ' is-live' : ''),
                'aria-hidden': true,
              }, thinkingIcon('ltd-task-svg')),
              h('div', { className: 'ltd-stephead-main' },
                h('span', { className: 'ltd-kicker' }, 'Étape ' + stepCounter + ' · Réflexion'),
                onlyReflection ? h('span', { className: 'ltd-status-badge ' + step.status },
                  step.status === 'done' ? '✓ Terminé' : step.status === 'failed' ? '✗ Échec' : 'En cours') : null,
                ...(onlyReflection ? (step.plugins || []).map((plugin, pluginIndex) => renderPluginBadge(plugin, pluginIndex, stepLive)) : []))),
            h('div', { className: 'ltd-reflection-text' }, displayedReflectionSummary),
            cotTranslationRemote || (reflectionTranslation && reflectionTranslation.status === 'error')
              ? h('div', { className: 'ltd-reflection-actions' },
                cotTranslationRemote ? h('button', {
                  type: 'button',
                  className: 'ltd-reflection-translate',
                  onClick: () => translateReflection(step, reflectionKey),
                  disabled: reflectionTranslationDisabled,
                  'aria-busy': reflectionTranslation && reflectionTranslation.status === 'loading' ? true : undefined,
                }, reflectionTranslationLabel) : null,
                reflectionTranslation && reflectionTranslation.status === 'error'
                  ? h('span', { className: 'ltd-reflection-status' }, tr('Traduction impossible')) : null)
              : null,
            displayedReflectionFull && displayedReflectionFull !== displayedReflectionSummary ? h('details', { className: 'ltd-reflection-details' },
              h('summary', null, 'Texte complet'),
              h('div', { className: 'ltd-reasoning-full' }, displayedReflectionFull)) : null))
        }
        if (step.reasoningSummary && hasActionCard) {
          children.push(h('span', { key: 'zoom-vlink-' + step.number, className: 'ltd-vlink', 'aria-hidden': true },
            h('span', { className: 'ltd-vlink-flow' })))
        }
        if (hasActionCard) {
          children.push(h('div', {
            key: 'zoom-action-' + step.number,
            className: 'ltd-card ltd-node' + (step.running ? ' ltd-node-run' : '')
              + (step.status === 'failed' ? ' ltd-node-failed' : '')
              + (step.status === 'done' ? ' ltd-node-complete' : '')
              + (step.responseSummary ? ' ltd-node-response' : '')
              + (flowAnswerStep && flowAnswerStep.number === step.number ? ' ltd-final-answer' : ''),
            ...cardHoverProps(actionHoverInfo),
          },
            h('div', { className: 'ltd-stephead' },
              h('span', {
                className: 'ltd-task-icon ltd-kind-' + taskKind + (stepLive ? ' is-live' : ''),
                'data-kind': taskKind,
                'aria-hidden': true,
              }, taskIcon(taskKind)),
              h('div', { className: 'ltd-stephead-main' },
                h('span', { className: 'ltd-kicker' }, 'Étape ' + stepCounter),
                h('span', { className: 'ltd-status-badge ' + step.status },
                  step.status === 'done' ? '✓ Terminé' : step.status === 'failed' ? '✗ Échec' : 'En cours'),
                isQuestion ? h('span', { className: 'ltd-question-badge' }, 'Question') : null,
                ...(step.plugins || []).map((plugin, pluginIndex) => renderPluginBadge(plugin, pluginIndex, stepLive)))),
            h('div', { className: 'ltd-text' }, step.text),
            step.errorSummary ? h('div', { className: 'ltd-error-detail' }, tr('Erreur : ') + step.errorSummary) : null,
            step.responseSummary ? h('div', { className: 'ltd-response-summary' }, step.responseSummary) : null,
            step.responseFull && step.responseFull !== step.responseSummary ? h('details', { className: 'ltd-reflection-details ltd-answer-details' },
              h('summary', null, 'Texte complet de la réponse'),
              h('div', { className: 'ltd-reasoning-full ltd-answer-full' }, displayResponseBody(step.responseFull))) : null))
        }
        if (step.tools.length) {
          children.push(h('div', {
            key: 'zoom-tools-' + step.number,
            className: 'ltd-tools' + (toolsLive ? ' is-live' : ''),
          },
            parallelCount > 1 ? h('div', { className: 'ltd-parallel' }, 'En parallèle · ' + parallelCount) : null,
            toolsLive ? h('span', { className: 'ltd-branch-pulse' }) : null,
            step.tools.slice(0, 8).map((tool, toolIndex) => {
              const info = {
                label: toolLabel(tool.name, tool.args),
                subject: tool.subject,
                name: tool.name,
                args: tool.args,
                error: tool.error,
              }
              return h('div', {
                className: 'ltd-tool ltd-tool-' + tool.status + ' ltd-kind-' + toolKind(tool.name),
                key: tool.callId || toolIndex,
                style: { '--ltd-i': toolIndex, '--ltd-depth': tool.depth },
                tabIndex: 0,
                onMouseEnter: () => setHovered(info),
                onMouseLeave: () => setHovered(null),
                onFocus: () => setHovered(info),
                onBlur: () => setHovered(null),
              },
                h('span', {
                  className: 'ltd-tool-state ' + tool.status,
                  'aria-label': tool.status === 'done' ? 'terminé' : tool.status === 'failed' ? 'échec' : 'en cours',
                }, tool.status === 'done' ? '✓' : tool.status === 'failed' ? '✗' : '●'),
                h('span', {
                  className: 'ltd-tool-ico' + (toolKind(tool.name) === 'memory' ? ' ltd-tool-ico-brain' : ''),
                  'aria-hidden': true,
                }, toolKind(tool.name) === 'memory' ? brainIcon('ltd-brain') : toolGlyph(tool.name)),
                h('span', { className: 'ltd-tool-name' }, (tool.depth ? '↳ ' : '') + toolLabel(tool.name, tool.args)),
                tool.subject ? h('span', { className: 'ltd-tool-subject' }, ' · ' + tool.subject) : null,
                tool.durationMs != null ? h('span', { className: 'ltd-tool-dur' }, formatDuration(tool.durationMs)) : null)
            }),
            step.tools.length > 8 ? h('div', { className: 'ltd-more' }, '+' + (step.tools.length - 8) + ' outils') : null))
        }
        return h('div', { className: 'ltd-zoom-content', key: 'zoom-' + schema.turn + '-' + step.number }, children)
      }
      const toileMemoryShown = memoryGraph && Array.isArray(memoryGraph.souvenirs) ? Math.min(6, memoryGraph.souvenirs.length) : 0
      const toileSteps = fallbackActive ? fallbackSchema.steps.slice(-6) : visibleSteps.slice(-6)
      const toileCards = toileSteps.map((step, index) => {
        const card = toileCardOf(step, pickedStep, hoveredStepNumber)
        card.pos = TOILE_POSITIONS[index] || TOILE_POSITIONS[TOILE_POSITIONS.length - 1]
        return card
      })
      const toileSources = extractToileSources(toileSteps)
      const toileLinks = buildToileLinks(toileCards, toileSources)
      const toileSignature = [
        toileCards.map((card) => [card.number, card.kind, card.task, card.title, card.sub, card.pos.join(','), (card.tools || []).map((tool) => [tool.kind, tool.glyph, tool.label, tool.subject, tool.status].join('~')).join('+')].join('~')).join('|'),
        toileSources.map((source) => [source.id, source.host, source.steps.join(',')].join('~')).join('|'),
        toileLinks.map((link) => [link.a, link.b, link.kind].join('>')).join('|'),
      ].join('#')
      const toileLegend = h('div', { className: 'ltd-toile-legend', 'aria-hidden': true },
        h('span', null, h('i', { className: 'ltd-toile-lg-line' }), tr('chronologie')),
        h('span', null, h('i', { className: 'ltd-toile-lg-brain' }), tr('cerveau')),
        h('span', null, h('i', { className: 'ltd-toile-lg-src' }), tr('source')))
      const toileActions = (overlay) => h('div', { className: 'ltd-toile-actions' },
        skippedCount > 0 ? h('button', {
          type: 'button',
          className: 'ltd-toile-action',
          onClick: () => { setFollow(false); writePref(baseKey + '.follow', false) },
          title: 'Afficher toutes les étapes',
        }, '… ' + skippedCount + ' avant') : null,
        hindsightEnabled ? h('button', {
          type: 'button',
          className: 'ltd-toile-action',
          onClick: () => selectHindsightGraphPanel(sillage.hindsightPanelId),
          title: 'Ouvrir le graphe Hindsight complet',
        }, tr('Ouvrir le graphe')) : null,
        overlay ? null : h('button', {
          type: 'button',
          className: 'ltd-toile-action is-accent',
          onClick: () => setToileOpen(true),
          title: 'Ouvrir la toile en grand',
        }, tr('Agrandir la toile')))
      const toileHeader = (overlay) => h('div', { className: 'ltd-toile-head' + (overlay ? ' is-overlay' : '') },
        h('div', { className: 'ltd-toile-head-main' },
          overlay ? h('div', { className: 'ltd-toile-kicker' }, tr('Trajectoire de l’agent')) : null,
          h('h2', { className: 'ltd-toile-heading' }, tr('Toile de recherche')),
          h('p', { className: 'ltd-toile-desc' }, tr('Les recherches sont des nœuds, leurs sources des satellites. Les fils relient les étapes dans l’ordre, aux domaines cités et à la mémoire du tour.')),
          h('div', { className: 'ltd-toile-meta' },
            h('span', { className: 'ltd-toile-meta-k' }, tr('Mémoire du tour')),
            (hindsightEnabled ? ' · ' + toileMemoryShown + ' affichés sur ' + memoryCountLabel : ' · ' + memoryCountLabel)
            + (memoryContextTurn ? ' (tour ' + memoryContextTurn + ')' : '')
            + (fallbackActive && fallbackSchema ? ' · étapes du tour ' + fallbackSchema.turn : '')
            + (memoryGraph && memoryGraph.bank ? ' · ' + memoryGraph.bank : ''))),
        h('div', { className: 'ltd-toile-head-side' }, toileLegend, toileActions(overlay)))
      const toileDemand = showPrompt ? h('div', { className: 'ltd-toile-demand' },
        h('span', { className: 'ltd-toile-target', 'aria-hidden': true },
          h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' },
            h('circle', { className: 'ring', cx: 12, cy: 12, r: 8.4, strokeDasharray: '3 3' }),
            h('circle', { cx: 12, cy: 12, r: 3.4 }),
            h('path', { d: 'M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22' }))),
        h('div', { className: 'ltd-toile-demand-body' },
          h('div', { className: 'ltd-toile-demand-k' }, h('i', { className: 'ltd-toile-demand-dot', 'aria-hidden': true }), tr('Demande')),
          h('div', { className: 'ltd-toile-demand-text' }, schema.prompt))) : null
      const toileInjected = memoryFacts
      const toileCalled = []
      for (const step of toileAllSteps) {
        for (const tool of (step.tools || [])) {
          const hindsightTool = /hindsight/i.test(String(tool.name || ''))
          if (!hindsightTool && toolKind(tool.name) !== 'memory') continue
          if (hindsightTool && !hindsightEnabled) continue
          toileCalled.push({
            key: String(tool.callId != null ? tool.callId : (step.number + ':' + toileCalled.length)),
            step: step.number,
            name: tool.name,
            label: toolLabel(tool.name, tool.args),
            subject: tool.subject || '',
            status: tool.status,
          })
        }
      }
      const toileGraph = hindsightEnabled && memoryGraph && Array.isArray(memoryGraph.souvenirs) ? memoryGraph.souvenirs : []
      const toileInjectionLabel = !memoryFacts.length
        ? tr('aucune injection mémoire')
        : (ownMemory
          ? (memoryContextTurn === schema.turn
            ? tr('injecté ce tour')
            : (tr('dernière injection') + (memoryContextTurn != null ? ' · ' + tr('tour') + ' ' + memoryContextTurn : '')))
          : (tr('dernière injection') + (memoryContextTurn != null ? ' · ' + tr('tour') + ' ' + memoryContextTurn : '')))
      const toileMemory = {
        injected: toileInjected,
        called: toileCalled,
        graph: toileGraph,
        injectionLabel: toileInjectionLabel,
        graphBank: hindsightEnabled && memoryGraph && memoryGraph.bank ? memoryGraph.bank : '',
        hindsight: hindsightEnabled,
        hindsightPanelId: sillage.hindsightPanelId,
        memoryEnabled,
      }
      const toileHandlers = {
        onCardEnter: (card, event) => { setHovered(card.info); setHoveredStepNumber(card.number); openZoomFromElement(card.number, event.currentTarget) },
        onCardLeave: (card) => { setHovered(null); setHoveredStepNumber((previous) => (previous === card.number ? null : previous)); scheduleZoomClose() },
        onCardFocus: (card, event) => { setHovered(card.info); setHoveredStepNumber(card.number); openZoomFromElement(card.number, event.currentTarget) },
        onCardBlur: (card) => { setHovered(null); setHoveredStepNumber((previous) => (previous === card.number ? null : previous)); scheduleZoomClose() },
        onCardClick: (card) => { setPickedStep(card.number) },
      }
      const toileStageProps = Object.assign({
        cards: toileCards,
        sources: toileSources,
        links: toileLinks,
        signature: toileSignature,
        brainLabel: tr('Mémoire du tour'),
        brainSub: tr('souvenirs reliés aux recherches'),
        memory: toileMemory,
      }, toileHandlers)
      const toileView = h('section', { className: 'ltd-toile-view', 'aria-label': 'Toile de recherche' },
        toileHeader(false),
        toileDemand,
        h(ToileStage, Object.assign({}, toileStageProps, { wideDefault: false, onBrainClick: () => setToileOpen(true) })))
      const toileOverlay = toileOpen ? h('div', {
        className: 'ltd-toile-overlay',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Toile de recherche',
        onClick: (event) => { if (event.target === event.currentTarget) setToileOpen(false) },
      },
        h('div', { className: 'ltd-toile-modal' },
          h('button', {
            type: 'button',
            className: 'ltd-toile-close',
            onClick: () => setToileOpen(false),
            'aria-label': 'Fermer la toile',
            title: 'Fermer',
          }, '✕'),
          toileHeader(true),
          toileDemand,
          h(ToileStage, Object.assign({}, toileStageProps, { wideDefault: true })))) : null
      const zoomOverlayStep = zoomStepNumber != null
        ? toileAllSteps.find((step) => step.number === zoomStepNumber)
        : null
      const zoomToileCard = zoomOverlayStep ? toileCards.find((card) => card.number === zoomOverlayStep.number) : null
      const zoomToileHead = zoomToileCard ? h('div', { className: 'ltd-toile-zoom-head' },
        h('span', { className: 'ltd-toile-icon ltd-kind-' + zoomToileCard.kind, 'aria-hidden': true }, taskIcon(zoomToileCard.kind)),
        h('div', { className: 'ltd-toile-zoom-headbody' },
          h('div', { className: 'ltd-toile-zoom-kind' }, 'ÉTAPE ' + zoomToileCard.number + ' · ' + zoomToileCard.task),
          h('div', { className: 'ltd-toile-zoom-title' }, zoomToileCard.title),
          zoomToileCard.sub ? h('div', { className: 'ltd-toile-zoom-sub' }, zoomToileCard.sub) : null)) : null
      const zoomOverlay = zoomOverlayStep && zoomAnchor ? h('div', {
        className: 'ltd-zoom-anchor',
        style: { left: zoomAnchor.x + 'px', top: zoomAnchor.y + 'px' },
      },
        h('div', {
          className: 'ltd-zoom-pop',
          onMouseEnter: () => { clearZoomTimer(); setHoveredStepNumber(zoomOverlayStep.number) },
          onMouseLeave: () => {
            setHoveredStepNumber((previous) => (previous === zoomOverlayStep.number ? null : previous))
            scheduleZoomClose()
          },
        }, zoomToileHead, renderZoomStep(zoomOverlayStep, toileAllSteps))) : null

      if (props.surface === 'composer') {
        const count = fallbackActive ? fallbackSchema.steps.length : allSteps.length
        const pill = h('button', {
          type: 'button',
          className: 'ltd-toile-pill',
          onClick: () => setToileOpen(true),
          title: 'Ouvrir la toile de recherche',
          'aria-label': 'Ouvrir la toile de recherche',
          'aria-expanded': toileOpen,
        },
          h('span', { className: 'ltd-toile-pill-ico', 'aria-hidden': true }, taskIcon('memory')),
          h('span', { className: 'ltd-toile-pill-label' }, tr('Toile de recherche')),
          h('span', { className: 'ltd-toile-pill-meta' }, 'tour ' + schema.turn + ' · ' + count + ' étape' + (count > 1 ? 's' : '') + (fallbackActive ? ' (précédent)' : '')))
        const portal = toileOpen
          ? (createPortal
            ? createPortal(React.createElement(React.Fragment, null, toileOverlay, zoomOverlay), document.body)
            : React.createElement(React.Fragment, null, toileOverlay, zoomOverlay))
          : null
        return React.createElement(React.Fragment, null, pill, portal)
      }

      const body = h('div', { className: 'ltd-body' + (open ? ' is-open' : '') },
        h('div', { className: 'ltd-body-inner' },
          toileView))

      const minimalRail = !open && baseSteps.length ? h('button', {
        type: 'button',
        className: 'ltd-minimal',
        key: 'minimal-rail',
        onClick: toggleOpen,
        title: 'Déplier la trajectoire',
        'aria-label': 'Déplier la trajectoire',
      }, baseSteps.flatMap((step, index) => {
        const kind = stepTaskKind(step)
        const item = []
        if (index > 0) item.push(h('span', {
          className: 'ltd-mini-link',
          key: 'mini-link-' + step.number,
          'aria-hidden': true,
        }))
        item.push(h('span', {
          className: 'ltd-task-icon ltd-mini-step ltd-kind-' + kind,
          key: 'mini-step-' + step.number,
          title: 'Étape ' + step.number + ' · ' + taskTitle(kind),
          'aria-hidden': true,
        }, taskIcon(kind)))
        return item
      })) : null

      const headerActionNodes = [
        h('button', {
          type: 'button',
          key: 'action-prev',
          className: 'ltd-toggle',
          onClick: () => navigateStep(-1),
          title: 'Étape précédente',
          'aria-label': 'Étape précédente',
        }, '‹'),
        h('button', {
          type: 'button',
          key: 'action-next',
          className: 'ltd-toggle',
          onClick: () => navigateStep(1),
          title: 'Étape suivante',
          'aria-label': 'Étape suivante',
        }, '›'),
        skippedCount > 0 ? h('button', {
          type: 'button',
          key: 'action-all',
          className: 'ltd-toggle',
          onClick: showAllAtCurrentView,
          title: 'Afficher les ' + skippedCount + ' étapes précédentes',
          'aria-label': 'Afficher les ' + skippedCount + ' étapes précédentes',
        }, '⇤') : null,
        h('button', {
          type: 'button',
          key: 'action-latest',
          className: 'ltd-toggle',
          onClick: goLatest,
          title: 'Aller à la dernière étape',
          'aria-label': 'Aller à la dernière étape',
        }, '⇥'),
        h('button', {
          type: 'button',
          key: 'action-follow',
          className: 'ltd-toggle' + (follow ? ' is-on' : ''),
          onClick: toggleFollow,
          title: follow ? 'Arrêter le suivi et afficher toutes les étapes' : 'Revenir au direct',
          'aria-label': follow ? 'Arrêter de suivre' : 'Revenir au direct',
          'aria-pressed': follow,
        }, '◉'),
        schema.stats.failed > 0 ? h('button', {
          type: 'button',
          key: 'action-errors',
          className: 'ltd-toggle' + (errorsOnly ? ' is-on' : ''),
          onClick: toggleErrorsOnly,
          title: 'Afficher uniquement les étapes en échec',
          'aria-label': 'Afficher uniquement les étapes en échec',
          'aria-pressed': errorsOnly,
        }, '✗') : null,
        h('button', {
          type: 'button',
          key: 'action-hidedone',
          className: 'ltd-toggle' + (hideDone ? ' is-on' : ''),
          onClick: toggleHideDone,
          title: 'Masquer les étapes terminées',
          'aria-label': 'Masquer les étapes terminées',
          'aria-pressed': hideDone,
        }, '☑'),
        h('span', {
          className: 'ltd-langswitch',
          key: 'action-lang',
        },
        h('button', {
          type: 'button',
          className: 'ltd-toggle ltd-lang' + (lang === 'fr' ? ' is-on' : ''),
          onClick: () => setLanguage('fr'),
          title: 'Français',
          'aria-label': 'Français',
          'aria-pressed': lang === 'fr',
        }, 'FR'),
        h('button', {
          type: 'button',
          className: 'ltd-toggle ltd-lang' + (lang === 'en' ? ' is-on' : ''),
          onClick: () => setLanguage('en'),
          title: 'English',
          'aria-label': 'English',
          'aria-pressed': lang === 'en',
        }, 'EN')),
      ]

      return localizeNode(h('section', {
        ref: dockRef,
        className: 'ltd-dock' + (schema.active ? '' : ' is-done')
          + (replaying ? ' is-replay' : ''),
        'aria-label': 'Trajectoire de l’agent',
      },
      h('div', { className: 'ltd-head' },
        h('span', { className: 'ltd-title' }, 'Trajectoire de l’agent'),
        h('span', { className: 'ltd-meta' }, meta.join(' · ')),
        toolStat ? (schema.stats.failed > 0 ? h('button', {
          type: 'button',
          className: 'ltd-toolstat ltd-failbtn' + toolStatClass,
          onClick: jumpToFailure,
          title: 'Aller à la première étape en échec',
        }, toolStat) : h('span', { className: 'ltd-toolstat' + toolStatClass }, toolStat)) : null,
        h('span', { className: 'ltd-state' + (schema.active && !replaying ? ' is-run' : '') }, stateLabel),
        ...headerActionNodes.filter(Boolean),
        allSteps.length ? h('button', {
          type: 'button',
          className: 'ltd-toggle' + (replaying ? ' is-on' : ''),
          onClick: toggleReplay,
          title: replaying ? 'Arrêter le rejeu' : 'Rejouer le tour',
          'aria-pressed': replaying,
        }, replaying ? '■' : '▶') : null,
        replaying ? h('button', {
          type: 'button',
          className: 'ltd-toggle ltd-wide',
          onClick: () => setReplaySpeed((value) => value === 1 ? 2 : value === 2 ? 4 : 1),
          title: 'Vitesse du rejeu',
        }, replaySpeed + '×') : null,
        h('button', {
          type: 'button',
          className: 'ltd-toggle',
          onClick: toggleOpen,
          'aria-expanded': open,
          title: open ? 'Replier le panneau' : 'Déplier le panneau',
        }, open ? '▾' : '▸')),
      body,
      minimalRail,
      zoomOverlay, toileOverlay), { skip: false, inInput: false })
    }

    function TrajectoryChatNode(props) {
      const node = props.node || {}
      const data = node.data || {}
      return h(LiveTrajectoryDock, {
        ...props,
        surface: 'chat',
        onlyTurn: data.turn != null ? data.turn : null,
      })
    }

    return {
      inject: ['slots', 'uiConversation', 'layout', 'configForms'],
      apply(ctx) {
        cotTranslationRemote = typeof ctx.get === 'function' ? ctx.get('remote.cotTranslation', false) || null : null
        layoutServiceForGraph = typeof ctx.get === 'function' ? (ctx.get('layout') || null) : null
        try {
          const forms = typeof ctx.get === 'function' ? ctx.get('configForms', false) : null
          if (forms && typeof forms.get === 'function') {
            const form = forms.get(SILLAGE_ENTRY_ID)
            if (form) {
              sillageConfigForm = form
              const syncConfig = () => {
                try {
                  const snapshot = form.getSnapshot()
                  if (snapshot && snapshot.value) applySillageConfig(snapshot.value)
                } catch (error) {}
              }
              ctx.effect(() => form.subscribe(syncConfig), 'sillage: settings')
              syncConfig()
            }
          }
        } catch (error) {}
        try {
          ctx.slots.inject('settings.section', () => ctx.slots.register({
            name: 'settings.section',
            id: 'sillage',
            order: 180,
            label: () => (uiLanguage === 'en' ? 'Sillage' : 'Sillage'),
          }, SillageSettingsSection))
        } catch (error) {}
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.plugin = 'dsh-sillage'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => style.remove()
        }, 'sillage: styles')
        ctx.effect(() => ctx.uiConversation.events.register(trajectoryChatNodeDefinition),
          'sillage: chat node definition')
        ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
          name: 'conversation.chat.node',
          key: TRAJECTORY_CHAT_KIND,
        }, TrajectoryChatNode))
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'live-trajectory-pill',
          order: 2,
          inject: (sessionId) => ({
            surface: 'composer',
            loadImage: (attachment) => {
              try {
                return ctx.uiConversation.imageUrl(sessionId, attachment)
              } catch (error) {
                return Promise.reject(error)
              }
            },
          }),
        }, LiveTrajectoryDock))
      },
    }
  },
})
