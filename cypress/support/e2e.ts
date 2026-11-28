import './commands'

beforeEach(() => {
  let deferredResizeNotifications = 0
  cy.on('uncaught:exception', (error) => {
    // Chrome can defer Quasar layout resize notifications to a subsequent frame.
    if (
      error.message.includes(
        '\n\n  > ResizeObserver loop completed with undelivered notifications.\n\n',
      ) &&
      ++deferredResizeNotifications <= 3
    ) {
      return false
    }
  })
})
