package scriptorium.story;

import scriptorium.story.check.BadStory;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.pieces.Issue;
import scriptorium.story.pieces.Items;
import scriptorium.story.pieces.Join;
import scriptorium.story.pieces.Merge;
import scriptorium.story.pieces.Split;
import scriptorium.util.Js;
import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Test group: story_rules. Java's checking, splitting, joining and merging give what the page's own rules gave, to the letter, for every case in
 * resources/rules/cases.jsonl (made by src/test/checks/rules/make-cases.mjs). -Dscriptorium.cases=… compares another file of them.
 */
public final class StoryRulesTest {
    private static final int SHOWN = 400;

    private StoryRulesTest() {}

    public static void run(Checks c) throws IOException {
        String other = System.getProperty("scriptorium.cases");
        Path file = other == null ? AppFolder.HOME.resolve("src/test/resources/rules/cases.jsonl") : Path.of(other);
        Map<String, Integer> asked = new TreeMap<>();
        Map<String, List<String>> wrong = new TreeMap<>();
        try (BufferedReader in = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            for (String line = in.readLine(); line != null; line = in.readLine()) {
                Map<String, Object> one = Json.object(line);
                String kind = Json.str(one.get("kind")), was = Js.file(one.get("answer")), now;
                asked.merge(kind, 1, Integer::sum);
                try {
                    now = Js.file(answer(kind, one));
                } catch (RuntimeException e) {
                    now = "stopped: " + e + " at " + e.getStackTrace()[0];
                }
                if (!now.equals(was)) wrong.computeIfAbsent(kind, k -> new ArrayList<>()).add("seed " + one.get("seed") + " " + one.getOrDefault("piece", "") + difference(was, now));
            }
        }
        for (String kind : List.of("check", "split", "join", "merge")) {
            List<String> bad = wrong.getOrDefault(kind, List.of());
            c.check(kind + ": Java's answer is the page's in all " + asked.get(kind) + " cases", asked.containsKey(kind) && bad.isEmpty(), bad.size() + " differ, such as " + String.join("\n   ", bad.stream().limit(6).toList()));
        }
    }

    private static Object answer(String kind, Map<String, Object> c) {
        return switch (kind) {
            case "check" -> check(Json.map(c.get("story")), Json.list(c.get("limits")));
            case "split" -> {
                Map<String, Object> out = new LinkedHashMap<>();
                Split.of(Json.map(c.get("story")), pieces(c.get("before"))).forEach((p, o) -> out.put(p, Js.file(o)));
                yield out;
            }
            case "join" -> Join.whole(pieces(c.get("pieces")));
            default -> merge(c);
        };
    }

    private static Map<String, Object> check(Map<String, Object> story, List<Object> l) {
        Map<String, Object> out = new LinkedHashMap<>();
        try {
            StoryCheck.Checked a = new StoryCheck(new StoryCheck.Limits(n(l, 0), n(l, 1), n(l, 2), n(l, 3))).check(story);
            out.put("story", a.story());
            out.put("cuts", a.cuts());
        } catch (BadStory e) {
            out.put("error", e.getMessage());
            out.put("bug", false);
        }
        return out;
    }

    private static Map<String, Object> merge(Map<String, Object> c) {
        Merge.Merged m = Merge.of(Json.str(c.get("piece")), Json.map(c.get("base")), Json.map(c.get("theirs")), Json.map(c.get("ours")), "Asha");
        List<Object> issues = new ArrayList<>();
        for (Issue i : m.issues()) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("path", i.path());
            if (i.mine() != Issue.GONE) o.put("mine", i.mine());
            if (i.theirs() != Issue.GONE) o.put("theirs", i.theirs());
            issues.add(o);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("merged", m.merged());
        out.put("issues", issues);
        Map<String, Object> chosen = m.merged() == null ? null : Json.object(Js.json(m.merged()));   // (then every question answered with what the other has)
        if (chosen != null) for (Issue i : m.issues()) if (!i.path().isEmpty()) Items.put(chosen, i.path(), i.theirs());
        out.put("chosen", chosen);
        return out;
    }

    private static Map<String, Map<String, Object>> pieces(Object v) {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        Json.map(v).forEach((p, o) -> out.put(p, Json.map(o)));
        return out;
    }

    private static int n(List<Object> l, int i) { return ((Number) l.get(i)).intValue(); }

    private static String difference(String was, String now) {
        int i = 0;
        while (i < was.length() && i < now.length() && was.charAt(i) == now.charAt(i)) i++;
        int from = Math.max(0, i - 120);
        return "\n   page: " + was.substring(from, Math.min(was.length(), i + SHOWN / 4)).replace("\n", " ") + "\n   Java: " + now.substring(from, Math.min(now.length(), i + SHOWN / 4)).replace("\n", " ");
    }
}
