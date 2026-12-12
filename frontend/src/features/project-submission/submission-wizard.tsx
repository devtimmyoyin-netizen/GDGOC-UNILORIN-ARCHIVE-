"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/api/client";
import { createProject, getProgrammes } from "@/shared/api/projects";
import { SiteHeader } from "@/shared/components/site-header";
import type {
  ProjectMemberSubmission,
  ProjectSubmission,
} from "@/shared/types/api";

type MemberField = keyof ProjectMemberSubmission;
type EditableMemberField = MemberField | "sameAsPhone";

interface MemberForm extends Omit<ProjectMemberSubmission, "role"> {
  role: ProjectMemberSubmission["role"] | "";
  sameAsPhone: boolean;
}

interface FormValues {
  name: string;
  teamName: string;
  programme: string;
  year: string;
  description: string;
  members: MemberForm[];
  githubUrl: string;
  liveUrl: string;
  cover: File | null;
  images: File[];
  appFile: File | null;
}

const currentYear = new Date().getFullYear();
const years = Array.from({ length: Math.max(1, currentYear - 1999) }, (_, index) =>
  String(currentYear - index),
);
const emptyMember = (): MemberForm => ({
  fullName: "",
  email: "",
  phone: "",
  whatsapp: "",
  role: "",
  sameAsPhone: false,
});

const initialForm = (): FormValues => ({
  name: "",
  teamName: "",
  programme: "",
  year: String(currentYear),
  description: "",
  members: [emptyMember()],
  githubUrl: "",
  liveUrl: "",
  cover: null,
  images: [],
  appFile: null,
});

const phonePattern = /^\+?[\d\s\-()]{7,20}$/;

function isValidWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function validateProjectInfo(form: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = "Project name is required";
  else if (form.name.trim().length > 100) errors.name = "Max 100 characters";

  if (!form.teamName.trim()) errors.teamName = "Team name is required";
  else if (form.teamName.trim().length > 100) errors.teamName = "Max 100 characters";

  if (!form.programme.trim()) errors.programme = "Programme is required";
  else if (form.programme.trim().length > 100) errors.programme = "Max 100 characters";

  const year = Number(form.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    errors.year = "Select a valid year";
  }

  if (!form.description.trim()) errors.description = "Description is required";
  else if (form.description.trim().length > 500) errors.description = "Max 500 characters";

  if (form.members.length === 0) {
    errors.members = "Add at least one team member";
  } else if (form.members.length > 20) {
    errors.members = "Add 20 team members or fewer";
  }

  form.members.forEach((member, index) => {
    if (!member.fullName.trim()) errors[`members.${index}.fullName`] = "Full name is required";
    if (!member.email.trim()) errors[`members.${index}.email`] = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email.trim())) {
      errors[`members.${index}.email`] = "Enter a valid email address";
    }

    if (!phonePattern.test(member.phone.trim())) {
      errors[`members.${index}.phone`] = "Enter a valid phone number";
    }
    if (!phonePattern.test(member.whatsapp.trim())) {
      errors[`members.${index}.whatsapp`] = "Enter a valid WhatsApp number";
    }
    if (!member.role) errors[`members.${index}.role`] = "Choose a role";
  });

  return errors;
}

function validateProjectFiles(form: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const githubPattern = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/;

  if (form.githubUrl.trim() && !githubPattern.test(form.githubUrl.trim())) {
    errors.githubUrl = "Enter a valid GitHub repository URL";
  }
  if (form.liveUrl.trim() && !isValidWebUrl(form.liveUrl.trim())) {
    errors.liveUrl = "Enter a valid http or https URL";
  }
  if (!form.githubUrl.trim() && !form.liveUrl.trim() && !form.appFile) {
    errors.links = "Add a GitHub link, live link, or app file";
  }
  if (!form.cover) {
    errors.cover = "A cover image is required";
  } else if (form.cover.size > 5 * 1024 * 1024) {
    errors.cover = "Cover image must be 5 MB or smaller";
  } else if (form.cover.type && !["image/jpeg", "image/png"].includes(form.cover.type)) {
    errors.cover = "Cover image must be a JPG or PNG";
  }

  if (form.images.length > 4) {
    errors.images = "You can add up to 4 extra images";
  }
  form.images.forEach((image, index) => {
    if (image.size > 5 * 1024 * 1024) {
      errors[`images.${index}`] = "Image must be 5 MB or smaller";
    } else if (image.type && !["image/jpeg", "image/png"].includes(image.type)) {
      errors[`images.${index}`] = "Image must be a JPG or PNG";
    }
  });

  if (form.appFile) {
    const extension = form.appFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "apk" && extension !== "zip") {
      errors.appFile = "App file must be an APK or ZIP";
    } else if (form.appFile.size > 100 * 1024 * 1024) {
      errors.appFile = "App file must be 100 MB or smaller";
    }
  }

  return errors;
}

function toSubmissionMember(member: MemberForm): ProjectMemberSubmission {
  if (!member.role) {
    throw new Error("A role is required for every team member.");
  }

  return {
    fullName: member.fullName,
    email: member.email,
    phone: member.phone,
    whatsapp: member.whatsapp,
    role: member.role,
  };
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <p className="field-error" role="alert">{children}</p>;
}

function ProgressSteps({
  step,
  onStepChange,
}: {
  step: 1 | 2;
  onStepChange: (step: 1 | 2) => void;
}) {
  const steps = [
    { number: 1, title: "Project info" },
    { number: 2, title: "Links & files" },
    { number: 3, title: "Added to archive" },
  ] as const;

  return (
    <ol aria-label="Submission progress" className="submission-progress">
      {steps.map((item) => {
        const complete = item.number < step;
        const active = item.number === step;
        const canGoBack = item.number === 1 && step === 2;

        return (
          <li key={item.number}>
            <button
              aria-current={active ? "step" : undefined}
              className={`progress-step${active ? " is-active" : ""}${complete ? " is-complete" : ""}`}
              disabled={!canGoBack}
              onClick={() => canGoBack && onStepChange(1)}
              type="button"
            >
              <span className="progress-icon" aria-hidden="true">
                {complete ? "✓" : item.number}
              </span>
              <span>{item.title}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function SubmissionWizard() {
  const router = useRouter();
  const [form, setForm] = useState<FormValues>(initialForm);
  const [step, setStep] = useState<1 | 2>(1);
  const [programmes, setProgrammes] = useState<string[]>([]);
  const [programmeError, setProgrammeError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getProgrammes(controller.signal)
      .then((response) => setProgrammes(response.data))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setProgrammeError(
          cause instanceof ApiError
            ? cause.message
            : "Programme suggestions could not be loaded.",
        );
      });

    return () => controller.abort();
  }, []);

  function updateForm<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field as string];
      if (field === "images" || field === "githubUrl" || field === "liveUrl") {
        for (const key of Object.keys(next)) {
          if (
            (field === "images" && key.startsWith("images.")) ||
            ((field === "githubUrl" || field === "liveUrl") && key === "links")
          ) {
            delete next[key];
          }
        }
      }
      return next;
    });
    setNotice(null);
  }

  function updateMember(index: number, field: EditableMemberField, value: string | boolean) {
    setForm((current) => ({
      ...current,
      members: current.members.map((member, memberIndex) => {
        if (memberIndex !== index) return member;
        if (field === "phone" && typeof value === "string" && member.sameAsPhone) {
          return { ...member, phone: value, whatsapp: value };
        }
        if (field === "whatsapp" && typeof value === "string") {
          return { ...member, whatsapp: value, sameAsPhone: false };
        }
        if (field === "sameAsPhone" && typeof value === "boolean") {
          return {
            ...member,
            sameAsPhone: value,
            whatsapp: value ? member.phone : member.whatsapp,
          };
        }
        return { ...member, [field]: value };
      }),
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`members.${index}.${field}`];
      return next;
    });
  }

  function addMember() {
    setForm((current) =>
      current.members.length >= 20
        ? current
        : { ...current, members: [...current.members, emptyMember()] },
    );
  }

  function removeMember(index: number) {
    setForm((current) => ({
      ...current,
      members: current.members.filter((_, memberIndex) => memberIndex !== index),
    }));
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !/^members\.\d+/.test(key)),
      ),
    );
  }

  function continueToFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateProjectInfo(form);
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length === 0) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function chooseCover(file: File | undefined) {
    updateForm("cover", file ?? null);
  }

  function chooseExtraImages(files: FileList | null) {
    const selected = files ? Array.from(files) : [];
    updateForm("images", [...form.images, ...selected].slice(0, 5));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = {
      ...validateProjectInfo(form),
      ...validateProjectFiles(form),
    };
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0 || !form.cover) return;

    setSubmitting(true);
    try {
      const submission: ProjectSubmission = {
        name: form.name,
        teamName: form.teamName,
        programme: form.programme,
        year: Number(form.year),
        description: form.description,
        githubUrl: form.githubUrl,
        liveUrl: form.liveUrl,
        members: form.members.map(toSubmissionMember),
        cover: form.cover,
        images: form.images,
        appFile: form.appFile,
      };
      const result = await createProject(submission);

      if (!result.id) {
        throw new ApiError("The API did not confirm this submission. Please try again.");
      }

      router.replace("/");
    } catch (cause) {
      if (cause instanceof ApiError) {
        setErrors((current) => ({ ...current, ...(cause.fields ?? {}) }));
        const projectInfoError = Object.keys(cause.fields ?? {}).some((key) =>
          /^(name|teamName|programme|year|description|members)(\.|$)/.test(key),
        );
        if (projectInfoError) setStep(1);
        setSubmitError(cause.message);
      } else {
        setSubmitError("Your project could not be submitted. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell submission-shell">
      <SiteHeader />
      <div className="submission-layout">
        <aside className="submission-intro">
          <p className="eyebrow">New Submission</p>
          <h1>Tell us what<br className="desktop-break" /> you built.</h1>
          <p className="submission-caption">
            Share your project with the GDGoC community and add it to the archive.
          </p>
          <ProgressSteps onStepChange={setStep} step={step} />
        </aside>

        <section aria-labelledby="submission-step-title" className="submission-card">
          {step === 1 ? (
            <form onSubmit={continueToFiles}>
              <div className="submission-card-heading">
                <p className="eyebrow">Step 1 of 2</p>
                <h2 id="submission-step-title">Project info</h2>
                <p>Start with the details people will use to find your project.</p>
              </div>

              {submitError && <p className="form-alert" role="alert">{submitError}</p>}

              <div className="form-grid two-columns">
                <label className="form-field">
                  <span>Project name</span>
                  <input
                    autoComplete="off"
                    maxLength={100}
                    onChange={(event) => updateForm("name", event.target.value)}
                    placeholder="e.g. Care compass"
                    value={form.name}
                  />
                  <FieldError>{errors.name}</FieldError>
                </label>
                <label className="form-field">
                  <span>Team name</span>
                  <input
                    autoComplete="off"
                    maxLength={100}
                    onChange={(event) => updateForm("teamName", event.target.value)}
                    placeholder="e.g. Team Northstar"
                    value={form.teamName}
                  />
                  <FieldError>{errors.teamName}</FieldError>
                </label>
              </div>

              <section aria-labelledby="builders-heading" className="members-editor">
                <div className="section-heading-row">
                  <div>
                    <h3 id="builders-heading">Builders</h3>
                    <p>Include a contact and role for each team member.</p>
                  </div>
                  <button
                    className="text-button"
                    disabled={form.members.length >= 20}
                    onClick={addMember}
                    type="button"
                  >
                    + Add builder
                  </button>
                </div>
                {errors.members && <FieldError>{errors.members}</FieldError>}
                {form.members.map((member, index) => (
                  <fieldset className="member-form-card" key={index}>
                    <legend>
                      <span>Team member {index + 1}</span>
                      {form.members.length > 1 && (
                        <button
                          aria-label={`Remove team member ${index + 1}`}
                          className="remove-member"
                          onClick={() => removeMember(index)}
                          type="button"
                        >
                          Remove
                        </button>
                      )}
                    </legend>
                    <div className="form-grid two-columns">
                      <label className="form-field">
                        <span>Full name</span>
                        <input
                          autoComplete="name"
                          maxLength={100}
                          onChange={(event) => updateMember(index, "fullName", event.target.value)}
                          placeholder="Builder name"
                          value={member.fullName}
                        />
                        <FieldError>{errors[`members.${index}.fullName`]}</FieldError>
                      </label>
                      <label className="form-field">
                        <span>Email</span>
                        <input
                          autoComplete="email"
                          maxLength={254}
                          onChange={(event) => updateMember(index, "email", event.target.value)}
                          placeholder="name@example.com"
                          type="email"
                          value={member.email}
                        />
                        <FieldError>{errors[`members.${index}.email`]}</FieldError>
                      </label>
                      <label className="form-field">
                        <span>Phone</span>
                        <input
                          autoComplete="tel"
                          onChange={(event) => updateMember(index, "phone", event.target.value)}
                          placeholder="+234 801 234 5678"
                          type="tel"
                          value={member.phone}
                        />
                        <FieldError>{errors[`members.${index}.phone`]}</FieldError>
                      </label>
                      <label className="form-field">
                        <span>WhatsApp</span>
                        <input
                          autoComplete="tel"
                          disabled={member.sameAsPhone}
                          onChange={(event) => updateMember(index, "whatsapp", event.target.value)}
                          placeholder="+234 801 234 5678"
                          type="tel"
                          value={member.whatsapp}
                        />
                        <FieldError>{errors[`members.${index}.whatsapp`]}</FieldError>
                      </label>
                      <label className="same-phone">
                        <input
                          checked={member.sameAsPhone}
                          onChange={(event) =>
                            updateMember(index, "sameAsPhone", event.target.checked)
                          }
                          type="checkbox"
                        />
                        Same as phone
                      </label>
                      <label className="form-field">
                        <span>Role</span>
                        <select
                          onChange={(event) => updateMember(index, "role", event.target.value)}
                          value={member.role}
                        >
                          <option value="">Select role</option>
                          <option value="developer">Developer</option>
                          <option value="designer">Designer</option>
                          <option value="team_lead">Team lead</option>
                        </select>
                        <FieldError>{errors[`members.${index}.role`]}</FieldError>
                      </label>
                    </div>
                  </fieldset>
                ))}
              </section>

              <div className="form-grid two-columns">
                <label className="form-field">
                  <span>Programme</span>
                  <input
                    autoComplete="off"
                    list="programme-options"
                    maxLength={100}
                    onChange={(event) => updateForm("programme", event.target.value)}
                    placeholder="Choose or enter a programme"
                    value={form.programme}
                  />
                  <datalist id="programme-options">
                    {programmes.map((programme) => (
                      <option key={programme} value={programme} />
                    ))}
                  </datalist>
                  <FieldError>{errors.programme}</FieldError>
                  {programmeError && (
                    <p className="field-hint" role="status">
                      Suggestions unavailable: {programmeError} You can still enter a programme.
                    </p>
                  )}
                </label>
                <label className="form-field">
                  <span>Tenure</span>
                  <select
                    onChange={(event) => updateForm("year", event.target.value)}
                    value={form.year}
                  >
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                  <FieldError>{errors.year}</FieldError>
                </label>
              </div>

              <label className="form-field description-field">
                <span>Description</span>
                <textarea
                  maxLength={500}
                  onChange={(event) => updateForm("description", event.target.value)}
                  placeholder="What problem does it solve, who is it for?"
                  rows={4}
                  value={form.description}
                />
                <span className="character-count">{form.description.length}/500</span>
                <FieldError>{errors.description}</FieldError>
              </label>

              {notice && <p className="form-notice" role="status">{notice}</p>}
              <div className="form-actions">
                <button
                  className="text-button save-draft-button"
                  onClick={() =>
                    setNotice(
                      "Draft saving is not available in the API yet. Your entries have not been saved.",
                    )
                  }
                  type="button"
                >
                  Save draft
                </button>
                <button className="button button-dark" type="submit">
                  Continue <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={submit}>
              <div className="submission-card-heading">
                <p className="eyebrow">Step 2 of 2</p>
                <h2 id="submission-step-title">Links &amp; files</h2>
                <p>Add a way to explore your work and choose a cover image.</p>
              </div>

              {submitError && <p className="form-alert" role="alert">{submitError}</p>}
              {errors.links && <p className="form-alert" role="alert">{errors.links}</p>}

              <div className="form-grid">
                <label className="form-field">
                  <span>GitHub repository</span>
                  <input
                    autoComplete="url"
                    onChange={(event) => updateForm("githubUrl", event.target.value)}
                    placeholder="https://github.com/..."
                    type="url"
                    value={form.githubUrl}
                  />
                  <FieldError>{errors.githubUrl}</FieldError>
                </label>
                <label className="form-field">
                  <span>Live project</span>
                  <input
                    autoComplete="url"
                    onChange={(event) => updateForm("liveUrl", event.target.value)}
                    placeholder="https://..."
                    type="url"
                    value={form.liveUrl}
                  />
                  <FieldError>{errors.liveUrl}</FieldError>
                </label>
              </div>

              <label className="form-field upload-field">
                <span>Cover image <span className="required-mark">*</span></span>
                <span className={`upload-dropzone${form.cover ? " has-file" : ""}`}>
                  <input
                    accept="image/jpeg,image/png"
                    aria-label="Choose a cover image"
                    onChange={(event) => chooseCover(event.target.files?.[0])}
                    type="file"
                  />
                  <span aria-hidden="true" className="upload-icon">▣</span>
                  <strong>{form.cover ? form.cover.name : "Drop an image or browse"}</strong>
                  <small>JPG or PNG · Max 5 MB</small>
                </span>
                <FieldError>{errors.cover}</FieldError>
              </label>

              <label className="form-field upload-field">
                <span>Extra images <span className="optional-label">(optional, up to 4)</span></span>
                <span className="upload-dropzone compact-dropzone">
                  <input
                    accept="image/jpeg,image/png"
                    aria-label="Choose extra project images"
                    multiple
                    onChange={(event) => chooseExtraImages(event.target.files)}
                    type="file"
                  />
                  <span aria-hidden="true" className="upload-icon">＋</span>
                  <strong>Add project images</strong>
                  <small>JPG or PNG · Max 5 MB each</small>
                </span>
                {form.images.length > 0 && (
                  <ul className="selected-files">
                    {form.images.map((image, index) => (
                      <li key={`${image.name}-${image.lastModified}-${index}`}>
                        <span>{image.name}</span>
                        <button
                          aria-label={`Remove ${image.name}`}
                          onClick={() =>
                            updateForm(
                              "images",
                              form.images.filter((_, fileIndex) => fileIndex !== index),
                            )
                          }
                          type="button"
                        >
                          Remove
                        </button>
                        <FieldError>{errors[`images.${index}`]}</FieldError>
                      </li>
                    ))}
                  </ul>
                )}
                <FieldError>{errors.images}</FieldError>
              </label>

              <label className="form-field upload-field">
                <span>App file <span className="optional-label">(optional)</span></span>
                <span className="app-file-control">
                  <input
                    accept=".apk,.zip,application/zip,application/vnd.android.package-archive"
                    aria-label="Choose an APK or ZIP app file"
                    onChange={(event) =>
                      updateForm("appFile", event.target.files?.[0] ?? null)
                    }
                    type="file"
                  />
                  <span aria-hidden="true" className="upload-icon">⇧</span>
                  <span>
                    <strong>{form.appFile?.name ?? "Upload APK or ZIP"}</strong>
                    <small>Maximum file size 100 MB</small>
                  </span>
                </span>
                <FieldError>{errors.appFile}</FieldError>
              </label>

              <div className="form-actions submission-final-actions">
                <button
                  className="text-button"
                  disabled={submitting}
                  onClick={() => {
                    setStep(1);
                    setSubmitError(null);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  type="button"
                >
                  ← Back
                </button>
                <button className="button button-dark" disabled={submitting} type="submit">
                  {submitting ? "Submitting…" : "Submit project"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
      <p className="submission-footer">
        Already submitted? <Link href="/">Back to the archive</Link>
      </p>
    </main>
  );
}
