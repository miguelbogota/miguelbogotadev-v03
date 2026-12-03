'use client';

import './project-info.styles.scss';

import { useEffect } from 'react';

import { analyticsService } from '@/modules/analytics';
import { seoService } from '@/modules/seo';
import { Container, Footer, SITE_NAME } from '@/modules/shared';

import { type Project } from '../../types/project.type';
import { InitiativeAccordion } from '../initiative-accordion';
import { ProjectMarkdown } from '../project-markdown';

/** Props for the ProjectInfo component. */
export type ProjectInfoProps = {
  project: Project;
  backButton?: React.ReactNode;
  closeButton?: React.ReactNode;
  manageDocumentTitle?: boolean;
};

/**
 * ProjectInfo component.
 * Displays project metadata and renders its long-form Markdown content.
 * This component is designed to be reusable and can be used in both the drawer and standalone pages.
 *
 * @param props - Project metadata, optional actions, and title-management behavior.
 * @returns The complete project details presentation.
 */
export function ProjectInfo(props: ProjectInfoProps) {
  const { project, backButton, closeButton, manageDocumentTitle = true } = props;
  const {
    displayName,
    summary,
    content,
    industry,
    startedAt,
    role,
    tags,
    artwork,
    links,
    initiatives,
  } = project;

  // Set document title when component mounts and clean up on unmount.
  useEffect(() => {
    if (!manageDocumentTitle) {
      return undefined;
    }

    document.title = seoService.getProjectMetadata(project).title?.toString() ?? SITE_NAME;
    return () => {
      document.title = SITE_NAME;
    };
  }, [project, manageDocumentTitle]);

  return (
    <div>
      {/* Action buttons container - only show if buttons are present */}
      <Container className="details-actions" maxWidth="50000px">
        <div className="action">{backButton}</div>
        <div className="action">{closeButton}</div>
      </Container>

      <Container className="project-info" maxWidth="1000px">
        {/* Project header */}
        <div className="header">
          <p>{startedAt}</p>
          <h1 id="drawer-title">{displayName}</h1>
          <span>{role}</span>
          {links && links.length > 0 && (
            <div className="links" aria-label={`${displayName} links`}>
              {links.map(({ url, label, icon }, index) => (
                <a
                  key={`${url}-${label}`}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${displayName}: ${label} (opens in a new tab)`}
                  title={`${label} (opens in a new tab)`}
                  onClick={() => analyticsService.trackLink('project', `resource-${index + 1}`)}
                >
                  <i className={icon} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Summary and tags wrapper */}
        <div className="summary-section">
          <p className="summary" id="drawer-description">
            {summary}
          </p>
          <div className="tags-section">
            <h3>{industry}</h3>
            <div className="tags">
              {tags.map((tag, index) => (
                <span key={tag}>{`${tag}${index < tags.length - 1 ? ' • ' : ''}`}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="artwork">
          {/* Project media uses remote URLs that are not configured for Next image optimization. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artwork.src} alt={artwork.alt} width={1200} height={630} fetchPriority="high" />
        </div>

        <article>
          <ProjectMarkdown markdown={content} />
        </article>
        <InitiativeAccordion initiatives={initiatives} />
      </Container>
      <Footer />
    </div>
  );
}
