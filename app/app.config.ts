// Every icon Nuxt UI can draw, mapped to the icon set of the brand: Heroicons, outline, 24 px grid, 1.5 px stroke
// (branding/brand.md D38 and the `icons` item). Nuxt UI's own defaults are Lucide, which is drawn with 2 px.
// tests/unit/icons.test.ts keeps this list inside Heroicons and the stroke equal to brand.md.
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'green',
      neutral: 'zinc'
    },
    icons: {
      arrowDown: 'i-heroicons-arrow-down',
      arrowLeft: 'i-heroicons-arrow-left',
      arrowRight: 'i-heroicons-arrow-right',
      arrowUp: 'i-heroicons-arrow-up',
      caution: 'i-heroicons-exclamation-circle',
      check: 'i-heroicons-check',
      chevronDoubleLeft: 'i-heroicons-chevron-double-left',
      chevronDoubleRight: 'i-heroicons-chevron-double-right',
      chevronDown: 'i-heroicons-chevron-down',
      chevronLeft: 'i-heroicons-chevron-left',
      chevronRight: 'i-heroicons-chevron-right',
      chevronUp: 'i-heroicons-chevron-up',
      close: 'i-heroicons-x-mark',
      copy: 'i-heroicons-document-duplicate',
      copyCheck: 'i-heroicons-clipboard-document-check',
      dark: 'i-heroicons-moon',
      drag: 'i-heroicons-ellipsis-vertical',
      edit: 'i-heroicons-pencil',
      ellipsis: 'i-heroicons-ellipsis-horizontal',
      error: 'i-heroicons-x-circle',
      external: 'i-heroicons-arrow-top-right-on-square',
      eye: 'i-heroicons-eye',
      eyeOff: 'i-heroicons-eye-slash',
      file: 'i-heroicons-document',
      folder: 'i-heroicons-folder',
      folderOpen: 'i-heroicons-folder-open',
      hash: 'i-heroicons-hashtag',
      info: 'i-heroicons-information-circle',
      light: 'i-heroicons-sun',
      loading: 'i-heroicons-arrow-path',
      menu: 'i-heroicons-bars-3',
      minus: 'i-heroicons-minus',
      panelClose: 'i-heroicons-chevron-double-left',
      panelOpen: 'i-heroicons-chevron-double-right',
      plus: 'i-heroicons-plus',
      reload: 'i-heroicons-arrow-path',
      search: 'i-heroicons-magnifying-glass',
      stop: 'i-heroicons-stop',
      star: 'i-heroicons-star',
      success: 'i-heroicons-check-circle',
      system: 'i-heroicons-computer-desktop',
      tip: 'i-heroicons-light-bulb',
      trash: 'i-heroicons-trash',
      upload: 'i-heroicons-arrow-up-tray',
      warning: 'i-heroicons-exclamation-triangle'
    }
  }
})
