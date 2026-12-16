package com.valleylog.farm;

public class GoalNotFoundException extends RuntimeException {

    public GoalNotFoundException() {
        super("Goal not found");
    }
}
