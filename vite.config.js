import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const page = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))

// base: './' keeps every emitted asset/link relative so the site works from
// a GitHub Pages subpath (https://user.github.io/<repo>/).
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        index: page('index.html'),
        restaurant: page('restaurant.html'),
        map: page('map.html'),
        addRestaurant: page('add-restaurant.html'),
        insights: page('insights.html'),
      },
    },
  },
})
