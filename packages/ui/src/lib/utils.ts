import { createCn } from "cn/config";

export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["body-md", "body-sm", "caption", "display-xl", "heading-lg", "number-md"] },
      ],
      shadow: [{ shadow: ["float", "paper"] }],
    },
  },
});
