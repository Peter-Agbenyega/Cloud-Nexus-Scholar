"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { academicSessions, getActiveAcademicSession } from "@/lib/academic-plan";
import { readAssignmentRecords } from "@/lib/assignment-store";
import {
  ActivityEvent,
  getActiveCourseSnapshots,
  getDashboardMetrics,
  getRoadmapCourseStatus,
  getWidthClass,
  readActivityFeed,
} from "@/lib/app-state";
import { AssignmentRecord } from "@/lib/types";

function getGreetingByTime() {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "morning";
  }

  if (hour < 18) {
    return "afternoon";
  }

  return "evening";
}

export default function AssignmentDashboard() {
  const activeSession = getActiveAcademicSession();
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);
  const [assignmentRecords, setAssignmentRecords] = useState<AssignmentRecord[]>([]);
  const [currentDate, setCurrentDate] = useState("");
  const [dashboardMetrics, setDashboardMetrics] = useState(() => getDashboardMetrics());
  const [tutorStatus, setTutorStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      setActivityFeed(readActivityFeed().slice(0, 10));
      setAssignmentRecords(readAssignmentRecords());
      setDashboardMetrics(getDashboardMetrics());
      setCurrentDate(
        new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }).format(new Date()),
      );
    } catch {}
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function checkTutorStatus() {
      try {
        const response = await fetch("/api/test");

        if (!response.ok) {
          throw new Error("Tutor status check failed");
        }

        const result = (await response.json()) as { ok?: boolean };

        if (!isMounted) {
          return;
        }

        setTutorStatus(result.ok ? "online" : "offline");
      } catch {
        if (isMounted) {
          setTutorStatus("offline");
        }
      }
    }

    void checkTutorStatus();

    return () => {
      isMounted = false;
    };
  }, []);

  const activeCourseCards = useMemo(
    () => getActiveCourseSnapshots(["CLCS 605", "CLCS 615"]),
    [],
  );

  const assignmentSnapshot = useMemo(() => {
    const submitted = assignmentRecords.filter((record) => record.status === "submitted");
    const notSubmitted = assignmentRecords.filter((record) => record.status !== "submitted");
    const peerRepliesNeeded = assignmentRecords.filter((record) => record.status === "peer_replies_needed");
    const readyNow = assignmentRecords.filter((record) => record.status === "ready_to_submit");
    const attentionSoon = [...notSubmitted].sort((a, b) => {
      const overdueBias = a.status === "overdue" ? -1 : b.status === "overdue" ? 1 : 0;
      if (overdueBias !== 0) {
        return overdueBias;
      }

      return (b.readinessScore ?? 0) - (a.readinessScore ?? 0);
    });

    return {
      submitted,
      notSubmitted,
      peerRepliesNeeded,
      readyNow,
      attentionSoon,
    };
  }, [assignmentRecords]);

  const stats = [
    {
      label: "Total topics studied",
      value: String(dashboardMetrics.completedTopics),
    },
    {
      label: "Professor Mode sessions completed",
      value: String(dashboardMetrics.professorSessions),
    },
    {
      label: "Average quiz score",
      value: `${dashboardMetrics.averageQuizScore || 0} / 10`,
    },
    {
      label: "Library entries saved",
      value: String(dashboardMetrics.libraryEntries),
    },
    {
      label: "Current planner completion %",
      value: `${dashboardMetrics.plannerCompletion.percent}%`,
    },
  ];

  const tutorStatusBadge =
    tutorStatus === "online"
      ? {
          className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-100",
          label: "Prof. Scholar — Online",
        }
      : tutorStatus === "offline"
        ? {
            className: "border-rose-500/30 bg-rose-500/10 text-rose-100",
            label: "Tutor offline — check API key",
          }
        : {
            className: "border-border/70 bg-panel/70 text-muted",
            label: "Checking tutor status...",
          };

  const commandCenterCards = [
    {
      icon: "🎓",
      title: "AI Tutor — Prof. Scholar",
      description: "4 modes: Tutor, Professor, Quiz, Assignment. Opens inside every course topic.",
      href: "/courses/clcs-605-introduction-to-cloud-computing/cloud-service-models",
    },
    {
      icon: "📅",
      title: "Academic Planner",
      description: "UMGC semester timeline, weekly checklists, assignment reminders.",
      href: "/planner",
    },
    {
      icon: "📚",
      title: "Knowledge Library",
      description: "Save notes, drafts, and professor-mode sessions. Includes integrity scanner.",
      href: "/library",
    },
    {
      icon: "🛡️",
      title: "Cyber Sandbox",
      description: "5 real defensive scenarios. IAM, containers, Kubernetes, supply chain, S3.",
      href: "/sandbox",
    },
    {
      icon: "🔍",
      title: "Integrity Scanner",
      description: "AI detection + patchwriting + citation gaps + voice consistency. No extra cost.",
      href: "/library",
    },
    {
      icon: "🗺️",
      title: "Program Roadmap",
      description: "Full UMGC path: MS Cloud Computing + Cybersecurity Certificate. 42 credits mapped.",
      href: "/roadmap",
    },
  ];

  function getAssignmentTone(status: AssignmentRecord["status"]) {
    switch (status) {
      case "ready_to_submit":
      case "submitted":
        return "border-emerald-400/35 bg-emerald-500/10 text-emerald-100";
      case "needs_revision":
      case "peer_replies_needed":
        return "border-amber-400/35 bg-amber-500/10 text-amber-100";
      case "overdue":
      case "practical_needed":
        return "border-rose-400/35 bg-rose-500/10 text-rose-100";
      case "draft_started":
      case "quiz_pending":
        return "border-sky-400/35 bg-sky-500/10 text-sky-100";
      default:
        return "border-border/70 bg-panel/70 text-muted";
    }
  }

  function formatAssignmentStatus(status: AssignmentRecord["status"]) {
    return status.replaceAll("_", " ");
  }

  return (
    <div className="space-y-8">
      <section className="rounded-card border border-border/70 bg-panel/80 p-6">
        <div className="text-xs uppercase tracking-[0.24em] text-accent">Command header</div>
        <h1 className="mt-3 text-5xl font-semibold text-text">Cloud Nexus Scholar</h1>
        <p className="mt-3 text-lg text-muted">Your private UMGC academic command center</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/revision" className="rounded-full border border-accent bg-accent px-5 py-2 font-semibold text-slate-950 hover:bg-accent/90">
            Open revision library
          </Link>
          <span className="rounded-full border border-border/70 px-4 py-2 text-sm text-muted">
            {currentDate || "Loading date..."}
          </span>
          <span className="rounded-full border border-accent/30 bg-accent/10 px-4 py-2 text-sm text-text">
            Good {getGreetingByTime()}, Peter.
          </span>
          <span
            className={`rounded-full border px-4 py-2 text-sm ${tutorStatusBadge.className}`}
          >
            {tutorStatusBadge.label}
          </span>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        {activeCourseCards.map(({ course, progress }) => (
          <article
            key={course.code}
            className="rounded-card border border-border/70 bg-panelAlt/70 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-accent">
                  {course.code}
                </div>
                <h2 className="mt-2 text-2xl font-semibold text-text">{course.title}</h2>
              </div>
              <div className="rounded-full border border-accent/30 bg-accent/10 px-4 py-2 text-sm text-text">
                Active — Summer 2026
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={`/courses/${course.slug}/${course.topics[0]?.slug ?? ""}`}
                className="rounded-full border border-accent bg-accent px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-accent/90"
              >
                Open Tutor
              </Link>
              <Link
                href="/planner"
                className="rounded-full border border-border/70 bg-panel/70 px-4 py-2 text-sm text-muted transition hover:border-accent/35 hover:text-text"
              >
                Open Planner
              </Link>
              <Link
                href={`/courses/${course.slug}`}
                className="rounded-full border border-border/70 bg-panel/70 px-4 py-2 text-sm text-muted transition hover:border-accent/35 hover:text-text"
              >
                View Topics
              </Link>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-muted">
                <span>Progress</span>
                <span>{progress.progressPercent}%</span>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-panel ring-1 ring-inset ring-white/5">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-accent/60 to-accent ${getWidthClass(
                    progress.progressPercent,
                  )}`}
                />
              </div>
            </div>
          </article>
        ))}

        <article className="rounded-card border border-accent/35 bg-accent/10 p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-accent">Most important feature</div>
              <h2 className="mt-2 text-2xl font-semibold text-text">✍️ Assignment Workspace</h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-text/90">
                Paste your work, get a polished answer in one click, copy and submit to LEO
              </p>
            </div>
            <Link
              href="/workspace"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-accent bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-accent/90"
            >
              Open Workspace →
            </Link>
          </div>
        </article>
      </section>

      <section className="rounded-card border border-border/70 bg-panel/80 p-6">
        <div className="text-xs uppercase tracking-[0.2em] text-muted">Mastery overview</div>
        <h2 className="mt-2 text-2xl font-semibold text-text">Operating metrics</h2>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-card border border-border/70 bg-panelAlt/60 p-5">
              <div className="text-xs uppercase tracking-[0.18em] text-muted">{stat.label}</div>
              <div className="mt-3 text-3xl font-semibold text-text">{stat.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card border border-border/70 bg-panel/80 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-accent">Submission dashboard</div>
            <h2 className="mt-2 text-2xl font-semibold text-text">Academic submission intelligence</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
              See which assignments are submitted, which are still open, which discussions still need peer replies, and which drafts are blocked by missing citations, word count, or practical evidence.
            </p>
          </div>
          <div className="grid min-w-72 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-panelAlt/55 px-4 py-3">
              <div className="text-xs uppercase tracking-[0.18em] text-muted">Submitted</div>
              <div className="mt-2 text-2xl font-semibold text-text">{assignmentSnapshot.submitted.length}</div>
            </div>
            <div className="rounded-2xl border border-border/70 bg-panelAlt/55 px-4 py-3">
              <div className="text-xs uppercase tracking-[0.18em] text-muted">Not submitted</div>
              <div className="mt-2 text-2xl font-semibold text-text">{assignmentSnapshot.notSubmitted.length}</div>
            </div>
            <div className="rounded-2xl border border-border/70 bg-panelAlt/55 px-4 py-3">
              <div className="text-xs uppercase tracking-[0.18em] text-muted">Peer replies needed</div>
              <div className="mt-2 text-2xl font-semibold text-text">{assignmentSnapshot.peerRepliesNeeded.length}</div>
            </div>
            <div className="rounded-2xl border border-border/70 bg-panelAlt/55 px-4 py-3">
              <div className="text-xs uppercase tracking-[0.18em] text-muted">Ready now</div>
              <div className="mt-2 text-2xl font-semibold text-text">{assignmentSnapshot.readyNow.length}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-2">
          {assignmentSnapshot.attentionSoon.slice(0, 6).map((assignment) => (
            <article key={assignment.id} className="rounded-2xl border border-border/70 bg-panelAlt/55 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-accent">
                    {assignment.course} {assignment.unit}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-text">{assignment.title}</h3>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs capitalize ${getAssignmentTone(assignment.status)}`}>
                  {formatAssignmentStatus(assignment.status)}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
                <span className="rounded-full border border-border/70 px-3 py-1">{assignment.type}</span>
                <span className="rounded-full border border-border/70 px-3 py-1">Due: {assignment.dueDate}</span>
                <span className="rounded-full border border-border/70 px-3 py-1">
                  {assignment.wordCountMin
                    ? `${assignment.wordCountMin}${assignment.wordCountMax ? `-${assignment.wordCountMax}` : "+"} words`
                    : "Word count not parsed"}
                </span>
                <span className="rounded-full border border-border/70 px-3 py-1">
                  {assignment.citationsRequired ? "Citations required" : "Citations not stated"}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between text-sm text-muted">
                <span>Submission readiness</span>
                <span>{assignment.readinessScore}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel ring-1 ring-inset ring-white/5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent/60 to-accent transition-[width] duration-300"
                  style={{ width: `${assignment.readinessScore}%` }}
                />
              </div>

              <div className="mt-4 text-sm text-text">
                Required action: {assignment.missingItems[0] || assignment.warnings[0] || "Open the unit assignment detail view to continue."}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <article className="rounded-card border border-border/70 bg-panelAlt/70 p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted">Recent activity feed</div>
          <h2 className="mt-2 text-2xl font-semibold text-text">Last 10 actions</h2>

          <div className="mt-5 space-y-3">
            {activityFeed.length > 0 ? (
              activityFeed.map((event) => (
                <div
                  key={event.id}
                  className="rounded-2xl border border-border/70 bg-panel/70 px-4 py-3"
                >
                  <div className="text-sm font-medium text-text">{event.action}</div>
                  <div className="mt-1 text-xs text-muted">
                    {event.courseCode} ·{" "}
                    {new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(event.timestamp))}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-border/70 bg-panel/70 px-4 py-3 text-sm text-muted">
                Activity will appear here once you start using the tutor, planner, library, and
                topic pages.
              </div>
            )}
          </div>
        </article>

        <article className="rounded-card border border-border/70 bg-panel/80 p-6">
          <div className="text-xs uppercase tracking-[0.2em] text-muted">Program roadmap preview</div>
          <h2 className="mt-2 text-2xl font-semibold text-text">Full program in one strip</h2>

          <div className="mt-6 flex flex-wrap gap-3">
            {academicSessions.flatMap((session) =>
              session.courses.map((course) => {
                const status = getRoadmapCourseStatus(course.courseCode);

                return (
                  <div
                    key={`${session.id}-${course.courseCode}`}
                    className={`rounded-full border px-4 py-3 text-sm ${
                      status === "complete"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
                        : status === "active"
                          ? "border-accent bg-accent/10 text-text"
                          : "border-border/70 bg-panelAlt/60 text-muted"
                    }`}
                  >
                    <div className="font-semibold">{course.courseCode}</div>
                    <div className="mt-1 text-xs uppercase tracking-[0.18em]">{status}</div>
                  </div>
                );
              }),
            )}
          </div>

          <div className="mt-6 rounded-card border border-border/70 bg-panelAlt/60 p-5">
            <div className="text-xs uppercase tracking-[0.18em] text-accent">Current timeline focus</div>
            <div className="mt-2 text-xl font-semibold text-text">{activeSession.label}</div>
            <div className="mt-2 text-sm text-muted">{activeSession.timeframe}</div>
          </div>
        </article>
      </section>

      <section className="rounded-card border border-border/70 bg-panel/80 p-6">
        <div className="text-xs uppercase tracking-[0.2em] text-muted">
          Your Command Center — All Systems Live
        </div>
        <h2 className="mt-2 text-2xl font-semibold text-text">Every module is built and ready to use.</h2>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {commandCenterCards.map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="rounded-card border border-border/70 bg-panelAlt/70 p-5 transition hover:border-accent/35 hover:bg-panelAlt/90"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border/70 bg-panel/70 text-2xl text-muted">
                  {card.icon}
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300">
                  Live
                </span>
              </div>
              <div className="mt-4 text-lg font-semibold text-text">{card.title}</div>
              <div className="mt-2 text-sm text-muted">{card.description}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
