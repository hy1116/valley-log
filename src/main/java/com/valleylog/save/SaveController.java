package com.valleylog.save;

import java.io.IOException;
import java.io.InputStream;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.valleylog.progress.ProgressCalculator;
import com.valleylog.progress.SaveProgress;

@RestController
@RequestMapping("/api/saves")
public class SaveController {

    private final SaveFileParser parser;
    private final ProgressCalculator calculator;

    public SaveController(SaveFileParser parser, ProgressCalculator calculator) {
        this.parser = parser;
        this.calculator = calculator;
    }

    /** Parses an uploaded main save file and returns its progress without storing anything. */
    @PostMapping("/parse")
    public SaveProgress parse(@RequestParam("file") MultipartFile file) throws IOException {
        try (InputStream in = file.getInputStream()) {
            return calculator.calculate(parser.parse(in));
        }
    }

    @ExceptionHandler(SaveParseException.class)
    ProblemDetail invalidSave(SaveParseException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }
}
