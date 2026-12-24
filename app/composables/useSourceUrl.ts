// The public source of this installation's software: the AGPL-3.0 asks every hosted copy to offer it to its users.
export const useSourceUrl = () => String(useRuntimeConfig().public.sourceUrl)
// The part of the README that says how to install.
export const useInstallUrl = () => `${useSourceUrl()}#run-it-with-docker`
