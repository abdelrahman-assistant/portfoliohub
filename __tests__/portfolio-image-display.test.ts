import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  DEFAULT_IMAGE_DISPLAY,
  imageAspectRatio,
  imageFrameStyle,
  imageObjectStyle,
  resolveImageDisplay,
} from '@/lib/image-display'
import {
  projectImageDisplay,
  projectItemCardImageDisplay,
  readProjectItemCardMeta,
  withProjectItemCardMeta,
} from '@/lib/project-card-visuals'
import { validateSections } from '@/lib/portfolio-schema'

const classic = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/ClassicTemplate.tsx'),
  'utf8',
)
const editorial = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/templates/EditorialMarketingTemplate.tsx'),
  'utf8',
)
const projectCard = readFileSync(
  resolve(process.cwd(), 'src/components/portfolio/ProjectCard.tsx'),
  'utf8',
)
const themeSettings = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/ThemeSettings.tsx'),
  'utf8',
)
const itemEditor = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/BuilderClient.tsx'),
  'utf8',
)
const galleryEditor = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/GalleryEditor.tsx'),
  'utf8',
)
const educationEditor = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/EducationEditor.tsx'),
  'utf8',
)
const customEditor = readFileSync(
  resolve(process.cwd(), 'src/app/profile/builder/CustomEditor.tsx'),
  'utf8',
)

describe('per-image display resolution', () => {
  it('keeps the legacy framed/cover/auto appearance by default', () => {
    expect(DEFAULT_IMAGE_DISPLAY).toEqual({
      mode: 'framed',
      fit: 'cover',
      aspect: 'auto',
      position: { x: 50, y: 50 },
    })
    expect(resolveImageDisplay(undefined)).toEqual(DEFAULT_IMAGE_DISPLAY)
    expect(resolveImageDisplay({})).toEqual(DEFAULT_IMAGE_DISPLAY)
    expect(resolveImageDisplay({ imageDisplay: { mode: 'bogus', aspect: '21:9' } })).toEqual(
      DEFAULT_IMAGE_DISPLAY,
    )
  })

  it('reads an image’s own mode, fit, ratio and focal point', () => {
    const display = resolveImageDisplay({
      imageDisplay: { mode: 'image', fit: 'contain', aspect: '4:3', position: { x: 120, y: -10 } },
    })
    expect(display).toEqual({
      mode: 'image',
      fit: 'contain',
      aspect: '4:3',
      position: { x: 100, y: 0 },
    })
    expect(imageFrameStyle(display)).toEqual({ aspectRatio: '4 / 3' })
    expect(imageObjectStyle(display)).toEqual({
      objectFit: 'contain',
      objectPosition: '100% 0%',
    })
  })

  it('uses per-image values over the old portfolio-wide fallback', () => {
    const legacy = { imageDisplay: { fit: 'contain', aspect: '1:1' } }
    expect(resolveImageDisplay(
      { imageDisplay: { mode: 'framed', fit: 'cover', aspect: '16:9' } },
      legacy,
    )).toEqual({
      mode: 'framed',
      fit: 'cover',
      aspect: '16:9',
      position: { x: 50, y: 50 },
    })
  })

  it('falls back to the saved portfolio-wide setting only for untouched images', () => {
    const legacy = { imageDisplay: { fit: 'contain', aspect: '1:1' } }
    expect(resolveImageDisplay({}, legacy)).toEqual({
      mode: 'framed',
      fit: 'contain',
      aspect: '1:1',
      position: { x: 50, y: 50 },
    })
    expect(resolveImageDisplay({ imagePosition: { x: 20, y: 30 } }, legacy)).toEqual({
      mode: 'framed',
      fit: 'contain',
      aspect: '1:1',
      position: { x: 20, y: 30 },
    })
  })

  it('maps legacy project card fields into per-image settings', () => {
    expect(projectImageDisplay({ content: { imageFit: 'contain', imageAspect: '3:4' } })).toEqual({
      mode: 'framed',
      fit: 'contain',
      aspect: '3:4',
      position: { x: 50, y: 50 },
    })
    expect(projectImageDisplay({ content: { imageDisplay: { mode: 'image' } } })).toEqual({
      mode: 'image',
      fit: 'cover',
      aspect: 'auto',
      position: { x: 50, y: 50 },
    })
  })
})

describe('per-image persistence', () => {
  it('round-trips project item display settings without affecting neighbours', () => {
    const content = withProjectItemCardMeta({}, 0, {
      imageDisplay: { mode: 'image', fit: 'contain', aspect: '3:4', position: { x: 25, y: 75 } },
    })
    const second = withProjectItemCardMeta(content, 1, {
      imageDisplay: { mode: 'framed', fit: 'cover', aspect: '16:9', position: { x: 10, y: 20 } },
    })
    expect(projectItemCardImageDisplay(readProjectItemCardMeta(second, 0))).toEqual({
      mode: 'image',
      fit: 'contain',
      aspect: '3:4',
      position: { x: 25, y: 75 },
    })
    expect(projectItemCardImageDisplay(readProjectItemCardMeta(second, 1))).toEqual({
      mode: 'framed',
      fit: 'cover',
      aspect: '16:9',
      position: { x: 10, y: 20 },
    })
  })

  it('accepts Education / Gallery / Custom / About imageDisplay JSON without a DB change', () => {
    const check = validateSections([
      {
        id: 'education-1',
        sectionType: 'education',
        sectionOrder: 1,
        content: {
          items: [
            {
              title: { en: 'Degree' },
              image: 'https://example.com/edu.jpg',
              imageDisplay: { mode: 'image', fit: 'contain', aspect: '4:3' },
            },
          ],
        },
      },
      {
        id: 'gallery-1',
        sectionType: 'gallery',
        sectionOrder: 2,
        content: {
          items: [
            {
              imageUrl: 'https://example.com/g.jpg',
              imageDisplay: { mode: 'framed', fit: 'contain', aspect: '1:1' },
            },
          ],
        },
      },
      {
        id: 'custom-1',
        sectionType: 'custom',
        sectionOrder: 3,
        content: {
          cards: [
            {
              title: { en: 'Card' },
              image: 'https://example.com/c.jpg',
              imageDisplay: { mode: 'framed', fit: 'cover', position: { x: 30, y: 70 } },
            },
          ],
        },
      },
      {
        id: 'about-1',
        sectionType: 'about',
        sectionOrder: 4,
        content: {
          biography: { en: 'Bio' },
          image: 'https://example.com/about.jpg',
          imageDisplay: { mode: 'image' },
        },
      },
    ])
    expect(check.ok).toBe(true)
  })
})

describe('per-image Builder wiring', () => {
  it('removes the portfolio-wide control from Theme settings', () => {
    expect(themeSettings).not.toContain('Section 3b: Image display')
    expect(themeSettings).not.toContain('handleImageDisplayChange')
    expect(themeSettings).not.toContain('theme-image-aspect')
  })

  it('edits each image in its own section editor', () => {
    expect(educationEditor).toContain('ImageDisplayControl')
    expect(galleryEditor).toContain('ImageDisplayControl')
    expect(customEditor).toContain('ImageDisplayControl')
    expect(itemEditor).toContain('value={itemMeta.imageDisplay}')
    expect(itemEditor).toContain("updateSectionContentRaw(selectedSection.id, 'imageDisplay', next)")
  })
})

describe('per-image rendering', () => {
  it('renders image-only without a frame or forced card chrome', () => {
    expect(projectCard).toContain("display.mode === 'image'")
    expect(projectCard).toContain('w-full h-auto rounded-lg')
    expect(classic).toContain('isImageOnlyDisplay(display)')
    expect(classic).toContain('w-full h-auto object-contain rounded-lg')
  })

  it('uses contain without clipping and cover with a focal point', () => {
    expect(imageAspectRatio('9:16')).toBe('9 / 16')
    expect(imageObjectStyle({
      mode: 'framed',
      fit: 'contain',
      aspect: 'auto',
      position: { x: 10, y: 90 },
    })).toEqual({ objectFit: 'contain', objectPosition: '10% 90%' })
    expect(classic).toContain('display.fit === \'contain\'')
    expect(classic).toContain('imageObjectStyle(display)')
    expect(editorial).toContain('projectImageDisplay(project, legacyImageDisplay)')
  })
})
