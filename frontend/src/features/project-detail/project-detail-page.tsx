"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { getProject } from "@/shared/api/projects";
import { RemoteImage } from "@/shared/components/remote-image";
import { SiteHeader } from "@/shared/components/site-header";
import type { ProjectDetail } from "@/shared/types/api";

interface ProjectDetailPageProps {
  id: string;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function ProjectDetailPage({ id }: ProjectDetailPageProps) {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getProject(id, controller.signal)
      .then(setProject)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof ApiError
            ? cause
            : new ApiError("Project details could not be loaded. Please try again."),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, reload]);

  return (
    <main className="page-shell detail-shell">
      <SiteHeader />

      {loading ? (
        <section aria-label="Loading project" className="detail-loading">
          <div className="detail-cover-skeleton" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-short" />
        </section>
      ) : error ? (
        <section aria-live="polite" className="state-panel error-panel detail-state">
          <h1>{error.status === 404 ? "Project not found" : "We couldn't load this project"}</h1>
          <p>
            {error.status === 404
              ? "This project may have been removed or the link may be incorrect."
              : error.message}
          </p>
          {error.status !== 404 && (
            <button
              className="button button-outline"
              onClick={() => {
                setError(null);
                setLoading(true);
                setReload((current) => current + 1);
              }}
              type="button"
            >
              Try again
            </button>
          )}
          <Link className="button button-outline" href="/">
            Back to archive
          </Link>
        </section>
      ) : project ? (
        <>
          <div className="detail-breadcrumb">
            <Link href="/">Archive</Link>
            <span aria-hidden="true">/</span>
            <span>{project.programme}</span>
            <span aria-hidden="true">/</span>
            <span>{project.year}</span>
          </div>

          <section aria-labelledby="project-title" className="detail-heading">
            <div>
              <p className="eyebrow">{project.programme}</p>
              <h1 id="project-title">{project.name}</h1>
              <div className="detail-facts">
                <span>{project.teamName}</span>
                <span>{project.year}</span>
                <span>Added {formatDate(project.createdAt)}</span>
              </div>
            </div>
          </section>

          <div className="detail-cover-frame">
            <RemoteImage
              alt={`Cover image for ${project.name}`}
              priority
              src={project.coverImageUrl}
            />
          </div>

          {project.images.length > 0 && (
            <section aria-label="More project images" className="detail-gallery">
              {project.images.map((image, index) => (
                <RemoteImage
                  alt={`${project.name}, image ${index + 1}`}
                  key={`${image}-${index}`}
                  src={image}
                />
              ))}
            </section>
          )}

          <section className="detail-content">
            <article className="about-project">
              <h2>About</h2>
              <p>{project.description}</p>
            </article>
            <aside className="project-sidebar">
              {(project.githubUrl || project.liveUrl || project.appFileUrl) && (
                <section aria-labelledby="resources-title">
                  <h2 id="resources-title">Resources</h2>
                  <ul className="resource-list">
                    {project.githubUrl && (
                      <li>
                        <a href={project.githubUrl} rel="noreferrer" target="_blank">
                          GitHub repository <span aria-hidden="true">↗</span>
                        </a>
                      </li>
                    )}
                    {project.liveUrl && (
                      <li>
                        <a href={project.liveUrl} rel="noreferrer" target="_blank">
                          Live project <span aria-hidden="true">↗</span>
                        </a>
                      </li>
                    )}
                    {project.appFileUrl && (
                      <li>
                        <a href={project.appFileUrl} rel="noreferrer" target="_blank">
                          Download app <span aria-hidden="true">↗</span>
                        </a>
                      </li>
                    )}
                  </ul>
                </section>
              )}
              {project.members.length > 0 && (
                <section aria-labelledby="members-title">
                  <h2 id="members-title">Team members</h2>
                  <ul className="member-list">
                    {project.members.map((member, index) => (
                      <li key={`${member.fullName}-${index}`}>{member.fullName}</li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>
          </section>
        </>
      ) : null}
    </main>
  );
}
