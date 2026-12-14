package com.valleylog.save;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Minimal immutable XML element tree, used for the small subtrees we extract from a save file. */
record XmlNode(String name, Map<String, String> attributes, List<XmlNode> children, String text) {

    Optional<XmlNode> child(String childName) {
        return children.stream().filter(c -> c.name.equals(childName)).findFirst();
    }

    List<XmlNode> children(String childName) {
        return children.stream().filter(c -> c.name.equals(childName)).toList();
    }

    /** Text of a direct child, or empty if missing/blank. */
    Optional<String> childText(String childName) {
        return child(childName).map(XmlNode::text).filter(t -> !t.isBlank());
    }

    Optional<XmlNode> firstChild() {
        return children.stream().findFirst();
    }

    /** Text of the first child element (e.g. the {@code <string>} or {@code <int>} inside a {@code <key>}). */
    Optional<String> firstChildText() {
        return firstChild().map(XmlNode::text).filter(t -> !t.isBlank());
    }
}
