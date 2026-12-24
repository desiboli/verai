import { createCn } from "cn/config";

export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "body-lg",
            "body-md",
            "body-sm",
            "caption",
            "display-xl",
            "display-lg",
            "heading-lg",
            "number-md",
          ],
        },
      ],
      shadow: [{ shadow: ["float", "paper"] }],
    },
  },
});
