import { cacheLife } from 'next/cache';

import { API_URL, RequestError } from '@/modules/shared/server';

import { type Project } from '../types/project.type';

/** Provides server-only access to the published project index. */
class ProjectService {
  /**
   * Fetches the published project index.
   * Callers should normally use `getCachedProjects` so Next.js owns freshness.
   *
   * @returns The published projects.
   * @throws {RequestError} When the project index cannot be loaded.
   */
  async getProjects(): Promise<Project[]> {
    try {
      const response = await fetch(`${API_URL}/projects.json`);

      if (!response.ok) {
        throw new RequestError({
          code: response.status,
          message: `The projects API request failed with status ${response.status}.`,
        });
      }

      return (await response.json()) as Project[];
    } catch (error) {
      if (error instanceof RequestError) {
        throw error;
      }

      throw new RequestError({
        code: 500,
        message: 'The projects API request could not be completed.',
      });
    }
  }
}

/** Shared server-side project service instance. */
export const projectService = new ProjectService();

/**
 * Returns the project index through the shared Next.js cache profile.
 *
 * @example
 * ```tsx
 * const projects = await getCachedProjects();
 * ```
 *
 * @returns The cached published projects.
 */
export async function getCachedProjects(): Promise<Project[]> {
  'use cache';
  // Keep the cache configuration adjacent to the Next.js function directive.
  // eslint-disable-next-line @stylistic/padding-line-between-statements
  cacheLife('projects');

  return projectService.getProjects();
}

/**
 * Finds one project in the shared cached index.
 * The lookup stays outside the cache boundary so `RequestError` keeps its class identity.
 *
 * @example
 * ```tsx
 * const project = await getCachedProject('portfolio-project');
 * ```
 *
 * @param projectId - Published project identifier.
 * @returns The matching project metadata.
 * @throws {RequestError} When the identifier is not found.
 */
export async function getCachedProject(projectId: string): Promise<Project> {
  const projects = await getCachedProjects();
  const project = projects.find((item) => item.id === projectId);

  if (!project) {
    throw new RequestError({
      code: 404,
      message: `Project "${projectId}" was not found.`,
    });
  }

  return project;
}
