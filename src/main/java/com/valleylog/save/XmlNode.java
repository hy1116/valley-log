package com.valleylog.save;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** 바뀌지 않는 최소한의 XML 요소 트리. 세이브 파일에서 뽑은 작은 하위 트리에 쓴다. */
record XmlNode(String name, Map<String, String> attributes, List<XmlNode> children, String text) {

    Optional<XmlNode> child(String childName) {
        return children.stream().filter(c -> c.name.equals(childName)).findFirst();
    }

    List<XmlNode> children(String childName) {
        return children.stream().filter(c -> c.name.equals(childName)).toList();
    }

    /** 직접 자식의 글자. 없거나 공백이면 비어 있다. */
    Optional<String> childText(String childName) {
        return child(childName).map(XmlNode::text).filter(t -> !t.isBlank());
    }

    Optional<XmlNode> firstChild() {
        return children.stream().findFirst();
    }

    /** 첫 자식 요소의 글자(예: {@code <key>} 안의 {@code <string>}이나 {@code <int>}). */
    Optional<String> firstChildText() {
        return firstChild().map(XmlNode::text).filter(t -> !t.isBlank());
    }
}
