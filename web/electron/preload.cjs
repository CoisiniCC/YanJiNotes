const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('handEyeDesktop', {
  platform: process.platform,
  isDesktop: true,
})
