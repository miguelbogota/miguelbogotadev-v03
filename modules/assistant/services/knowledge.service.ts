import { type Project, projectService } from '@/modules/project/server';

/** Compact project information intended for assistant discovery. */
export type ProjectSummary = Pick<
  Project,
  'displayName' | 'companyName' | 'role' | 'industry' | 'tags' | 'summary'
> & {
  /** Focused context written specifically for assistant retrieval. */
  assistantContext: string;
};

/** Provides compact discovery and focused retrieval over published projects. */
class KnowledgeService {
  /**
   * Returns compact summaries for discovering relevant portfolio work.
   *
   * @returns Assistant-facing project fields without full Markdown content or media.
   */
  async getSummarizedProjects(): Promise<ProjectSummary[]> {
    const projects = await projectService.getProjects();

    return projects.map((project) => ({
      displayName: project.displayName,
      companyName: project.companyName,
      role: project.role,
      industry: project.industry,
      tags: project.tags,
      summary: project.summary,
      assistantContext: project.metadata.assistantContext,
    }));
  }

  /**
   * Finds complete project records using only assistant-facing summary fields.
   *
   * @param query - Technology, company, role, industry, title, or project concept to find.
   * @returns Up to three complete projects ordered by the number of matching query terms.
   */
  async searchProjects(query: string): Promise<Project[]> {
    const terms = query
      .toLocaleLowerCase()
      .split(/\s+/u)
      .map((term) => term.trim())
      .filter(Boolean);

    if (terms.length === 0) {
      return [];
    }

    const projects = await projectService.getProjects();

    return projects
      .map((project) => ({
        project,
        score: terms.filter((term) => this.getSearchText(project).includes(term)).length,
      }))
      .filter(({ score }) => score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3)
      .map(({ project }) => project);
  }

  /** Returns normalized searchable text from the compact project contract. */
  private getSearchText(project: Project): string {
    return [
      project.id,
      project.displayName,
      project.companyName,
      project.role,
      project.industry,
      ...project.tags,
      project.summary,
      project.metadata.assistantContext,
    ]
      .join(' ')
      .toLocaleLowerCase();
  }
}

/** Shared server-side portfolio knowledge service. */
export const knowledgeService = new KnowledgeService();
