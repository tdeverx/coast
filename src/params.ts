import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
  /** An address a page could have. The API and build assets keep their plain answers. */
  page: (param) => (/^(?:api|_app)(?:\/|$)/.test(param) ? undefined : param),
});
