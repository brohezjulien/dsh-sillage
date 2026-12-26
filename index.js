/**
 * Sillage — host half.
 *
 * The visualization is browser-only. This half declares the plugin's
 * configuration so DSH can render and persist it in the Settings panel.
 */
import z from '@deepseek-ai/schemastery'

export const Config = z.object({
  memorySource: z.union([
    z.const('auto'),
    z.const('dsh'),
    z.const('hindsight'),
    z.const('none'),
  ]).default('auto').volatile().description(
    'Source de la mémoire du tour : auto (mémoire injectée par DSH + Hindsight si présent), dsh (mémoire injectée seulement), hindsight (graphe et outils Hindsight), none (aucune mémoire).',
  ),
  hindsightGraph: z.boolean().default(true).volatile().description(
    'Afficher le graphe Hindsight et le bouton « Ouvrir le graphe » quand le mode mémoire laisse Hindsight disponible.',
  ),
  hindsightPanelId: z.string().default('view-0806c4db-graphe-hindsight').volatile().description(
    'Identifiant du panneau du graphe Hindsight installé dans ce profil.',
  ),
})

export function apply() {}
